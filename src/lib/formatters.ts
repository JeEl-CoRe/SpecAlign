import {
  DRAFT_BRIEF_FIELDS,
  TBC,
  type DraftBrief,
  type Project,
} from "@/lib/schema";
import { getFreelancerById } from "@/lib/freelancers";

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatFieldText(brief: DraftBrief, key: keyof DraftBrief): string {
  const val = brief[key];
  if (Array.isArray(val)) {
    return val.length > 0 ? val.join("\n") : TBC;
  }
  return val.trim() || TBC;
}

export function formatBriefAsMarkdown(project: Project): string {
  const analysis = project.briefAnalysis;
  const freelancer = getFreelancerById(project.freelancerId);

  if (!analysis) {
    return `# ${project.projectName}\n\n- **Client:** ${project.clientName}\n- **Freelancer:** ${freelancer?.name ?? project.freelancerId}\n\n## Original Request\n\n${project.rawRequest}\n`;
  }

  const { draftBrief, requirements, ambiguities, contradictions, readiness } =
    analysis;

  const lines: string[] = [
    `# Project Brief: ${draftBrief.projectTitle}`,
    "",
    `- **Client:** ${project.clientName}`,
    `- **Freelancer:** ${freelancer?.name ?? project.freelancerId}`,
    `- **Readiness:** ${readiness.replace(/_/g, " ").toUpperCase()}`,
    `- **Generated:** ${new Date(project.updatedAt).toLocaleString()}`,
    "",
    "---",
    "",
    "## 1. Grounded Project Brief",
    "",
  ];

  for (const field of DRAFT_BRIEF_FIELDS) {
    if (field.key === "projectTitle") continue;
    lines.push(`### ${field.label}`);
    if (field.key === "coreFeatures") {
      for (const item of draftBrief.coreFeatures) {
        lines.push(`- ${item}`);
      }
    } else {
      lines.push(formatFieldText(draftBrief, field.key));
    }
    lines.push("");
  }

  lines.push("## 2. Requirements Audit (Source-Cited)", "");
  for (const status of ["confirmed", "unclear", "missing"] as const) {
    const group = requirements.filter((r) => r.status === status);
    if (group.length === 0) continue;
    lines.push(`### ${status.toUpperCase()} (${group.length})`);
    for (const item of group) {
      const quotePart = item.span?.verified
        ? ` — _Quote: "${item.span.quote}"_`
        : "";
      lines.push(`- **[${item.category}]** ${item.text}${quotePart}`);
    }
    lines.push("");
  }

  if (contradictions.length > 0) {
    lines.push("## 3. Contradictions Requiring Resolution", "");
    for (const c of contradictions) {
      lines.push(`- **${c.severity.toUpperCase()}:** ${c.explanation}`);
      lines.push(`  - Quote A: "${c.quoteA.quote}"`);
      lines.push(`  - Quote B: "${c.quoteB.quote}"`);
    }
    lines.push("");
  }

  if (ambiguities.length > 0) {
    lines.push("## 4. Flagged Ambiguities", "");
    for (const a of ambiguities) {
      lines.push(
        `- **"${a.term}"** — ${a.whyAmbiguous} _(Decision needed: ${a.decisionNeeded})_`
      );
    }
    lines.push("");
  }

  if (project.clarificationQuestions.length > 0) {
    lines.push("## 5. Client Clarifying Questions", "");
    project.clarificationQuestions.forEach((q, idx) => {
      lines.push(
        `${idx + 1}. **[${q.priority.toUpperCase()}]** ${q.question}`
      );
      if (q.answer) {
        lines.push(`   - **Client Answer:** ${q.answer}`);
      }
    });
    lines.push("");
  }

  if (project.checklist.length > 0) {
    lines.push("## 6. Deliverables & Requirements Checklist", "");
    for (const item of project.checklist) {
      const box = item.completed ? "x" : " ";
      const tag =
        item.verificationStatus === "confirmed" ? "Confirmed" : TBC;
      lines.push(
        `- [${box}] **${item.title}** (${tag}) — _Expected Output:_ ${item.expectedOutput}`
      );
    }
    lines.push("");
  }

  const imageObs = project.referenceImages.filter(
    (img) => img.aiObservations.length > 0
  );
  if (imageObs.length > 0) {
    lines.push(
      "## 7. Reference Image Observations (Inspiration — Confirm with Client)",
      ""
    );
    for (const img of imageObs) {
      lines.push(`### ${img.name}`);
      for (const obs of img.aiObservations) {
        lines.push(`- **[${obs.category}]** ${obs.observation}`);
      }
      lines.push("");
    }
  }

  return lines.join("\n").trim() + "\n";
}

export function formatBriefAsPlainText(project: Project): string {
  const analysis = project.briefAnalysis;
  const freelancer = getFreelancerById(project.freelancerId);

  if (!analysis) {
    return `PROJECT: ${project.projectName}\nCLIENT: ${project.clientName}\nFREELANCER: ${freelancer?.name ?? project.freelancerId}\n\nORIGINAL REQUEST:\n${project.rawRequest}\n`;
  }

  const { draftBrief, contradictions, ambiguities } = analysis;
  const lines: string[] = [
    `PROJECT BRIEF: ${draftBrief.projectTitle}`,
    `Client: ${project.clientName}`,
    `Freelancer: ${freelancer?.name ?? project.freelancerId}`,
    `Readiness: ${analysis.readiness.replace(/_/g, " ").toUpperCase()}`,
    "=".repeat(64),
    "",
  ];

  for (const field of DRAFT_BRIEF_FIELDS) {
    if (field.key === "projectTitle") continue;
    lines.push(`${field.label.toUpperCase()}:`);
    if (field.key === "coreFeatures") {
      draftBrief.coreFeatures.forEach((f) => lines.push(`  • ${f}`));
    } else {
      lines.push(`  ${formatFieldText(draftBrief, field.key)}`);
    }
    lines.push("");
  }

  if (contradictions.length > 0) {
    lines.push("CONTRADICTIONS TO RESOLVE:");
    contradictions.forEach((c, idx) => {
      lines.push(`  ${idx + 1}. [${c.severity.toUpperCase()}] ${c.explanation}`);
      lines.push(`     Quote A: "${c.quoteA.quote}"`);
      lines.push(`     Quote B: "${c.quoteB.quote}"`);
    });
    lines.push("");
  }

  if (ambiguities.length > 0) {
    lines.push("VAGUE TERMS NEEDING CLARIFICATION:");
    ambiguities.forEach((a) => {
      lines.push(`  • "${a.term}" — ${a.decisionNeeded}`);
    });
    lines.push("");
  }

  if (project.clarificationQuestions.length > 0) {
    lines.push("OPEN QUESTIONS FOR CLIENT:");
    project.clarificationQuestions.forEach((q, idx) => {
      lines.push(`  ${idx + 1}. [${q.priority.toUpperCase()}] ${q.question}`);
      if (q.answer) lines.push(`     Answer: ${q.answer}`);
    });
    lines.push("");
  }

  return lines.join("\n").trim() + "\n";
}

export function buildPrintableBriefHtml(project: Project): string {
  const analysis = project.briefAnalysis;
  const freelancer = getFreelancerById(project.freelancerId);
  const title = analysis?.draftBrief.projectTitle ?? project.projectName;

  const fieldRows = analysis
    ? DRAFT_BRIEF_FIELDS.filter((f) => f.key !== "projectTitle")
        .map((field) => {
          const val = analysis.draftBrief[field.key];
          const isTbcVal = Array.isArray(val)
            ? val.length === 0 || val.every((x) => x === TBC)
            : val.trim() === TBC;

          const bodyHtml = Array.isArray(val)
            ? `<ul>${val
                .map(
                  (item) =>
                    `<li class="${item === TBC ? "tbc" : ""}">${escapeHtml(item)}</li>`
                )
                .join("")}</ul>`
            : `<p class="${isTbcVal ? "tbc" : ""}">${escapeHtml(val)}</p>`;

          return `<div class="field"><h3>${escapeHtml(field.label)}</h3>${bodyHtml}</div>`;
        })
        .join("")
    : `<p>${escapeHtml(project.rawRequest)}</p>`;

  const contradictionsHtml =
    analysis && analysis.contradictions.length > 0
      ? `<section><h2>Contradictions Detected (${analysis.contradictions.length})</h2>${analysis.contradictions
          .map(
            (c) =>
              `<div class="alert"><strong>${escapeHtml(c.severity.toUpperCase())}:</strong> ${escapeHtml(c.explanation)}<div class="quotes"><div><em>Quote A:</em> "${escapeHtml(c.quoteA.quote)}"</div><div><em>Quote B:</em> "${escapeHtml(c.quoteB.quote)}"</div></div></div>`
          )
          .join("")}</section>`
      : "";

  const questionsHtml =
    project.clarificationQuestions.length > 0
      ? `<section><h2>Client Clarifying Questions</h2><ol>${project.clarificationQuestions
          .map(
            (q) =>
              `<li><strong>[${escapeHtml(q.priority.toUpperCase())}]</strong> ${escapeHtml(q.question)}${
                q.answer
                  ? `<div class="answer">Answer: ${escapeHtml(q.answer)}</div>`
                  : ""
              }</li>`
          )
          .join("")}</ol></section>`
      : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>BriefReady — ${escapeHtml(title)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; max-width: 820px; margin: 32px auto; padding: 0 24px; line-height: 1.55; }
    header { border-bottom: 2px solid #e2e8f0; padding-bottom: 16px; margin-bottom: 24px; }
    h1 { margin: 0 0 8px; font-size: 24px; }
    .meta { color: #475569; font-size: 13px; display: flex; flex-wrap: wrap; gap: 16px; }
    h2 { font-size: 16px; margin: 28px 0 12px; color: #1e293b; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; }
    .field { margin-bottom: 16px; page-break-inside: avoid; }
    .field h3 { font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; margin: 0 0 4px; }
    .field p, .field ul { margin: 0; font-size: 14px; }
    .tbc { display: inline-block; background: #fef3c7; color: #92400e; padding: 2px 8px; border-radius: 6px; font-weight: 600; font-size: 12px; }
    .alert { background: #fff1f2; border: 1px solid #fecdd3; border-radius: 8px; padding: 12px; margin-bottom: 10px; font-size: 13px; }
    .quotes { margin-top: 6px; color: #881337; font-size: 12px; }
    .answer { margin-top: 4px; color: #065f46; font-weight: 500; }
    @media print { body { margin: 0; } }
  </style>
</head>
<body>
  <header>
    <h1>${escapeHtml(title)}</h1>
    <div class="meta">
      <span><strong>Client:</strong> ${escapeHtml(project.clientName)}</span>
      <span><strong>Freelancer:</strong> ${escapeHtml(freelancer?.name ?? project.freelancerId)}</span>
      <span><strong>Readiness:</strong> ${escapeHtml((analysis?.readiness ?? "unreviewed").replace(/_/g, " ").toUpperCase())}</span>
    </div>
  </header>
  <section>
    <h2>Grounded Project Brief</h2>
    ${fieldRows}
  </section>
  ${contradictionsHtml}
  ${questionsHtml}
</body>
</html>`;
}
