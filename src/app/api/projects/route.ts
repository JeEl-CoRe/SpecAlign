import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { CreateProjectInputSchema } from "@/lib/schema";
import { createProject, listProjects } from "@/lib/store";
import { getFreelancerById } from "@/lib/freelancers";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const freelancerId =
      request.nextUrl.searchParams.get("freelancerId")?.trim() || undefined;
    const projects = await listProjects(freelancerId);
    return NextResponse.json({ projects }, { status: 200 });
  } catch (error) {
    console.error("[GET /api/projects] Error:", error);
    return NextResponse.json(
      { error: "Failed to load projects." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = CreateProjectInputSchema.parse(body);

    const freelancer = getFreelancerById(parsed.freelancerId);
    if (!freelancer) {
      return NextResponse.json(
        { error: "Selected freelancer was not found." },
        { status: 400 }
      );
    }

    const project = await createProject(parsed);
    return NextResponse.json({ project }, { status: 201 });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        {
          error: "Invalid project request payload.",
          issues: error.issues.map((i) => ({
            path: i.path.join("."),
            message: i.message,
          })),
        },
        { status: 400 }
      );
    }
    console.error("[POST /api/projects] Error:", error);
    return NextResponse.json(
      { error: "Failed to create project." },
      { status: 500 }
    );
  }
}
