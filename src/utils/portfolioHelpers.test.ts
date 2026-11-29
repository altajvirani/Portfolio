import test from "node:test";
import assert from "node:assert/strict";
import {
  computeActiveSections,
  filterSkillNodes,
  resolveActiveNodeForFilter,
  groupExperienceByOrganization,
  getTabContrastColors,
} from "./portfolioHelpers";
import { WORK_EXPERIENCE, ORGANIZATION_PROFILES } from "../data/portfolioData";

test("computeActiveSections highlights section containing focal line", () => {
  const active = computeActiveSections(
    [
      { id: "hero", top: -500, bottom: 50 },
      { id: "experience", top: 50, bottom: 900 },
      { id: "projects", top: 900, bottom: 1800 },
    ],
    900,
    550,
    3000,
  );
  assert.deepEqual(active, ["experience"]);
});

test("computeActiveSections highlights last section at bottom of page", () => {
  const active = computeActiveSections(
    [
      { id: "experience", top: -1800, bottom: -900 },
      { id: "contact", top: 400, bottom: 880 },
    ],
    900,
    2100,
    3000,
  );
  assert.deepEqual(active, ["contact"]);
});

test("filterSkillNodes and resolveActiveNodeForFilter keep active node valid", () => {
  const nodes = [
    { id: "mcp", category: "agentic", connections: ["aca"] },
    { id: "aca", category: "cloud", connections: ["mcp"] },
  ];
  assert.equal(filterSkillNodes(nodes, "cloud").length, 1);
  assert.equal(resolveActiveNodeForFilter(nodes, "mcp", "cloud"), "aca");
  assert.equal(resolveActiveNodeForFilter(nodes, "mcp", "all"), "mcp");
});

test("groupExperienceByOrganization groups WORK_EXPERIENCE under LTM with logo and progression", () => {
  const groups = groupExperienceByOrganization(WORK_EXPERIENCE, ORGANIZATION_PROFILES);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].organization.id, "ltm");
  assert.equal(groups[0].organization.name, "LTM");
  assert.equal(groups[0].organization.logoUrl, "/assets/ltm-logo.svg");
  assert.equal(groups[0].items.length, 3);
  assert.deepEqual(groups[0].roleProgression, [
    "Graduate Engineer Trainee",
    "Software Engineer",
  ]);
});

test("groupExperienceByOrganization segregates multiple companies and synthesizes fallback metadata", () => {
  const sample = [
    {
      id: "r1",
      organizationId: "acme",
      organization: "Acme Cloud",
      businessUnit: "Core AI",
      location: "Bengaluru, IN",
      role: "Senior Engineer",
      period: "Jan 2027 – Present",
    },
    {
      id: "r2",
      organizationId: "ltm",
      organization: "LTM",
      location: "Mumbai, IN",
      role: "Software Engineer",
      period: "Sep 2024 – Dec 2026",
    },
    {
      id: "r3",
      organizationId: "ltm",
      organization: "LTM",
      location: "Mumbai, IN",
      role: "Graduate Engineer Trainee",
      period: "Jun 2024 – Sep 2024",
    },
  ];

  const groups = groupExperienceByOrganization(sample, ORGANIZATION_PROFILES);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].organization.id, "acme");
  assert.equal(groups[0].organization.name, "Acme Cloud");
  assert.equal(groups[0].organization.tenure, "Jan 2027 – Present");
  assert.equal(groups[0].items.length, 1);

  assert.equal(groups[1].organization.id, "ltm");
  assert.equal(groups[1].items.length, 2);
  assert.deepEqual(groups[1].roleProgression, [
    "Graduate Engineer Trainee",
    "Software Engineer",
  ]);
});

test("getTabContrastColors enforces dark text on light themes and white on dark themes", () => {
  assert.equal(getTabContrastColors({ btnClass: "skeuo-btn-amber" }).textColor, "text-[#18181B]");
  assert.equal(getTabContrastColors({ btnClass: "skeuo-btn-cobalt" }).textColor, "text-white");
});
