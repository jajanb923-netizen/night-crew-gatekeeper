import { defineSkill } from "@future-agi/omega-core";

// Generated skill manifests for every skill `omega.agent.json` declares. A SkillManifest is
// declarative, so these are real skills: they contribute prompt guidance and memory seeds. Replace
// the instructions with reviewed policy before release.
export const scaffoldSkills = [
  defineSkill({
    name: "repo-inspection",
    version: "1.0.0",
    description: "Inspect SonarQube issues, dependency state, docs drift and test health before acting.",
    instructions: "Read the SonarQube gate and issues first, then npm outdated/audit and README drift. Classify every finding safe or needs-human; never auto-fix security, major-version, or vulnerability findings.",
    metadata: { source: "night-crew-gatekeeper" }
  }),
  defineSkill({
    name: "test-driven-debugging",
    version: "1.0.0",
    description: "Verify every fix with typecheck and tests; revert on red.",
    instructions: "A fix merges only when typecheck and the test suite are green and the SonarQube quality gate passes. On any failure, revert the branch and record the reason in the morning report.",
    metadata: { source: "night-crew-gatekeeper" }
  })
];
