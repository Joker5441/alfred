"use client";

/**
 * Workspace registry: which component renders each kind of project.
 *
 * To add a specialised workspace (e.g. "podcast"):
 *   1. add "podcast" to WorkspaceKind in src/core/types.ts
 *   2. create src/components/workspaces/podcast/workspace.tsx
 *   3. register it below
 * Anything not registered falls back to the generic, template-driven workspace.
 */
import type { ComponentType } from "react";
import type { Project, WorkspaceKind } from "@/core/types";
import { GenericWorkspace } from "./generic/workspace";
import { PersonalWorkspace } from "./personal/workspace";
import { PhotographyWorkspace } from "./photography/workspace";
import { ProfessionalWorkspace } from "./professional/workspace";
import { PropertySaleWorkspace } from "./property-sale/workspace";
import { RentalWorkspace } from "./rental/workspace";

export const WORKSPACES: Record<WorkspaceKind, ComponentType<{ project: Project }>> = {
  professional: ProfessionalWorkspace,
  photography: PhotographyWorkspace,
  rental: RentalWorkspace,
  "property-sale": PropertySaleWorkspace,
  personal: PersonalWorkspace,
  generic: GenericWorkspace,
};
