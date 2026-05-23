---
schema: prodstars/v1.0
product: "docker-security"
version: "1.0.0"
maintainer: "schmug/prodstars"
license: "Apache-2.0"
updated: "2026-05-23"
minimum_rating: 3.5
tags:
  - docker
  - container-security
  - first-party-pack

domains:
  - id: x-docker-image
    name: "Image hygiene"
    description: "Build-time properties of the container image: base image, layers, build directives."
    weight: 1.0
    checks:
      - id: x-docker-image-001
        name: "Base image does not use :latest tag"
        description: >
          The Dockerfile MUST NOT pull a base image with the floating `:latest`
          tag. Floating tags make builds non-reproducible and silently change
          the contents of the image between rebuilds.
        severity: medium
        weight: { developer: 6, community: null }
        tags: ["unimplemented-eval"]
        eval:
          method: file_contains
          target: "Dockerfile"
          operator: not_matches
          value: '^FROM\s+\S+:latest(\s|$)'
        pass_score: 6
        remediation:
          summary: "Pin the base image to an explicit version tag or digest."
          commands:
            - "# Replace `FROM node:latest` with e.g. `FROM node:20.11.0-bookworm`"
          docs_url: "https://docs.docker.com/build/building/best-practices/#pin-base-image-versions"
        cwe: "CWE-1104"

      - id: x-docker-image-002
        name: "Base image pinned by digest"
        description: >
          The Dockerfile SHOULD pin its base image by sha256 digest (not just a
          version tag) so the exact image bytes are reproducible across pulls.
        severity: medium
        weight: { developer: 5, community: null }
        tags: ["unimplemented-eval"]
        eval:
          method: file_contains
          target: "Dockerfile"
          operator: matches
          value: '^FROM\s+\S+@sha256:[0-9a-f]{64}'
        pass_score: 5
        remediation:
          summary: "Append `@sha256:<digest>` to the FROM line."
          commands:
            - "docker pull node:20.11.0-bookworm && docker inspect --format='{{index .RepoDigests 0}}' node:20.11.0-bookworm"
          docs_url: "https://docs.docker.com/build/building/best-practices/#pin-base-image-versions"

      - id: x-docker-image-003
        name: "Container runs as a non-root USER"
        description: >
          The Dockerfile MUST declare a USER directive that switches away from
          root before the process starts. Running as root in a container
          dramatically expands the blast radius of any in-container RCE.
        severity: critical
        weight: { developer: 10, community: null }
        tags: ["unimplemented-eval"]
        eval:
          method: file_contains
          target: "Dockerfile"
          operator: matches
          value: '^USER\s+(?!root\b|0\b)\S+'
        pass_score: 10
        remediation:
          summary: "Add a `USER` directive that switches to a non-root user."
          commands:
            - "# In your Dockerfile:"
            - "RUN useradd --system --no-create-home --uid 10001 app"
            - "USER app"
          docs_url: "https://docs.docker.com/build/building/best-practices/#user"
        cwe: "CWE-250"

      - id: x-docker-image-004
        name: "HEALTHCHECK declared"
        description: >
          The Dockerfile SHOULD declare a HEALTHCHECK so orchestrators can
          detect and replace unhealthy containers.
        severity: low
        weight: { developer: 4, community: null }
        tags: ["unimplemented-eval"]
        eval:
          method: file_contains
          target: "Dockerfile"
          operator: matches
          value: '^HEALTHCHECK\s+'
        pass_score: 4
        remediation:
          summary: "Add a HEALTHCHECK directive that probes a known-good endpoint."
          commands:
            - 'HEALTHCHECK --interval=30s --timeout=3s CMD curl -fsS http://localhost:8080/health || exit 1'
          docs_url: "https://docs.docker.com/reference/dockerfile/#healthcheck"

      - id: x-docker-image-005
        name: ".dockerignore present"
        description: >
          A `.dockerignore` file SHOULD exist at the repo root to keep secrets,
          local credentials, and developer cruft out of the build context.
        severity: low
        weight: { developer: 5, community: null }
        tags: ["unimplemented-eval"]
        eval:
          method: file_exists
          target: ".dockerignore"
          operator: eq
          value: "true"
        pass_score: 5
        remediation:
          summary: "Create a `.dockerignore` excluding .git, node_modules, .env, and similar."
          commands:
            - "printf '.git\\nnode_modules\\n.env*\\n*.log\\n' > .dockerignore"
          docs_url: "https://docs.docker.com/build/building/context/#dockerignore-files"

  - id: x-docker-runtime
    name: "Container runtime"
    description: "Runtime configuration enforced by the container engine: privileges, capabilities, resource limits."
    weight: 1.2
    checks:
      - id: x-docker-runtime-001
        name: "Container is not privileged"
        description: >
          The running container MUST NOT have the `--privileged` flag. A
          privileged container disables most isolation between the container
          and the host kernel.
        severity: critical
        weight: { developer: 10, community: null }
        tags: ["unimplemented-eval"]
        eval:
          method: command
          target: "docker inspect --format='{{.HostConfig.Privileged}}' $PRODSTARS_CONTAINER"
          operator: eq
          value: "false"
        pass_score: 10
        remediation:
          summary: "Remove `--privileged` and grant only specific capabilities with `--cap-add`."
          docs_url: "https://docs.docker.com/reference/cli/docker/container/run/#privileged"
        cwe: "CWE-250"

      - id: x-docker-runtime-002
        name: "Read-only root filesystem"
        description: >
          The container SHOULD run with a read-only root filesystem
          (`--read-only`), with writable state confined to explicit volumes or
          tmpfs mounts.
        severity: high
        weight: { developer: 8, community: null }
        tags: ["unimplemented-eval"]
        eval:
          method: command
          target: "docker inspect --format='{{.HostConfig.ReadonlyRootfs}}' $PRODSTARS_CONTAINER"
          operator: eq
          value: "true"
        pass_score: 8
        remediation:
          summary: "Run with `--read-only` and mount writable paths via `--tmpfs` or named volumes."
          commands:
            - "docker run --read-only --tmpfs /tmp <image>"
          docs_url: "https://docs.docker.com/reference/cli/docker/container/run/#read-only"

      - id: x-docker-runtime-003
        name: "No --cap-add=ALL"
        description: >
          The container MUST NOT be granted the full Linux capability set.
          Drop ALL capabilities by default and add back only what is required.
        severity: high
        weight: { developer: 7, community: null }
        tags: ["unimplemented-eval"]
        eval:
          method: command
          target: "docker inspect --format='{{.HostConfig.CapAdd}}' $PRODSTARS_CONTAINER"
          operator: not_contains
          value: "ALL"
        pass_score: 7
        remediation:
          summary: "Replace `--cap-add=ALL` with `--cap-drop=ALL` plus specific `--cap-add` for what you actually need."
          docs_url: "https://docs.docker.com/engine/containers/run/#runtime-privilege-and-linux-capabilities"

      - id: x-docker-runtime-004
        name: "Memory limit set"
        description: >
          The container SHOULD have an explicit memory limit so a runaway
          process cannot OOM the host.
        severity: medium
        weight: { developer: 6, community: null }
        tags: ["unimplemented-eval"]
        eval:
          method: command
          target: "docker inspect --format='{{.HostConfig.Memory}}' $PRODSTARS_CONTAINER"
          operator: gt
          value: "0"
        pass_score: 6
        remediation:
          summary: "Run with `--memory=<bytes>` or set `mem_limit` in compose."
          commands:
            - "docker run --memory=512m <image>"
          docs_url: "https://docs.docker.com/config/containers/resource_constraints/"

      - id: x-docker-runtime-005
        name: "Restart policy set"
        description: >
          The container SHOULD have a non-default restart policy so it recovers
          from crashes without manual intervention.
        severity: medium
        weight: { developer: 5, community: null }
        tags: ["unimplemented-eval"]
        eval:
          method: command
          target: "docker inspect --format='{{.HostConfig.RestartPolicy.Name}}' $PRODSTARS_CONTAINER"
          operator: neq
          value: "no"
        pass_score: 5
        remediation:
          summary: "Set `--restart=unless-stopped` or `--restart=always`."
          docs_url: "https://docs.docker.com/engine/containers/start-containers-automatically/"

  - id: x-docker-secrets
    name: "Secrets & configuration"
    description: "Credential and secret hygiene in image build inputs and runtime configuration."
    weight: 1.5
    checks:
      - id: x-docker-secrets-001
        name: "No credential-like ENV values in Dockerfile"
        description: >
          The Dockerfile MUST NOT bake credential-like values into `ENV`
          directives. Anything in `ENV` lives in the image layer history
          forever, even if overridden at runtime.
        severity: critical
        weight: { developer: 10, community: null }
        tags: ["unimplemented-eval"]
        eval:
          method: file_contains
          target: "Dockerfile"
          operator: not_matches
          value: '^ENV\s+\S*(PASSWORD|SECRET|TOKEN|API[_-]?KEY|PRIVATE[_-]?KEY)\S*\s*='
        pass_score: 10
        remediation:
          summary: "Inject secrets at runtime via the orchestrator or `docker run --env-file`, never via `ENV`."
          docs_url: "https://docs.docker.com/build/building/secrets/"
        cwe: "CWE-798"

      - id: x-docker-secrets-002
        name: "No .env file COPY'd into image"
        description: >
          The Dockerfile MUST NOT COPY a `.env` file into the image. .env files
          typically contain real credentials and they become part of the image
          layer permanently.
        severity: critical
        weight: { developer: 9, community: null }
        tags: ["unimplemented-eval"]
        eval:
          method: file_contains
          target: "Dockerfile"
          operator: not_matches
          value: '^COPY\s+.*\.env(\s|$)'
        pass_score: 9
        remediation:
          summary: "Add `.env*` to `.dockerignore` and pass env vars at runtime instead."
          docs_url: "https://docs.docker.com/build/building/secrets/"
        cwe: "CWE-538"

      - id: x-docker-secrets-003
        name: "No credential-like build ARGs"
        description: >
          Build-time ARGs for credentials still leak into image history and
          layer caches. Use BuildKit `--secret` mounts instead.
        severity: high
        weight: { developer: 8, community: null }
        tags: ["unimplemented-eval"]
        eval:
          method: file_contains
          target: "Dockerfile"
          operator: not_matches
          value: '^ARG\s+\S*(PASSWORD|SECRET|TOKEN|API[_-]?KEY|PRIVATE[_-]?KEY)\S*'
        pass_score: 8
        remediation:
          summary: "Replace credential ARGs with BuildKit secret mounts: `RUN --mount=type=secret,id=foo ...`."
          docs_url: "https://docs.docker.com/build/building/secrets/"
        cwe: "CWE-798"

  - id: x-docker-supplychain
    name: "Supply chain"
    description: "Image provenance, vulnerability posture, and supply-chain attestations."
    weight: 1.0
    checks:
      - id: x-docker-supplychain-001
        name: "Image free of HIGH/CRITICAL CVEs"
        description: >
          A vulnerability scanner MUST report no HIGH or CRITICAL CVEs against
          the image. The default scanner is trivy; swap for your own by
          overriding the eval target.
        severity: high
        weight: { developer: 9, community: null }
        tags: ["unimplemented-eval"]
        eval:
          method: command
          target: "trivy image --quiet --exit-code 1 --severity HIGH,CRITICAL $PRODSTARS_IMAGE"
          operator: eq
          value: "0"
        pass_score: 9
        remediation:
          summary: "Run `trivy image <image>` locally, upgrade the base image, and patch vulnerable dependencies."
          commands:
            - "trivy image $PRODSTARS_IMAGE"
          docs_url: "https://aquasecurity.github.io/trivy/"

      - id: x-docker-supplychain-002
        name: "Docker daemon >= 24.0.0"
        description: >
          Older Docker engines lack several rootless and security features.
          Run a reasonably current daemon.
        severity: low
        weight: { developer: 4, community: null }
        tags: ["unimplemented-eval"]
        eval:
          method: semver
          target: "docker version --format '{{.Server.Version}}'"
          operator: gte
          value: "24.0.0"
        pass_score: 4
        remediation:
          summary: "Upgrade Docker Engine to 24.0.0 or newer."
          docs_url: "https://docs.docker.com/engine/install/"

      - id: x-docker-supplychain-003
        name: "Image signed (cosign verify)"
        description: >
          The image SHOULD have a verifiable signature so deployers can prove
          it came from the expected builder.
        severity: medium
        weight: { developer: 6, community: null }
        tags: ["unimplemented-eval"]
        eval:
          method: command
          target: "cosign verify --certificate-identity-regexp '.*' --certificate-oidc-issuer-regexp '.*' $PRODSTARS_IMAGE"
          operator: eq
          value: "0"
        pass_score: 6
        remediation:
          summary: "Sign the image at publish time with `cosign sign`."
          commands:
            - "cosign sign $PRODSTARS_IMAGE"
          docs_url: "https://docs.sigstore.dev/cosign/signing/signing_with_containers/"

      - id: x-docker-supplychain-004
        name: "SBOM artifact present"
        description: >
          A Software Bill of Materials (SPDX or CycloneDX) SHOULD ship
          alongside the image to support downstream vulnerability auditing.
        severity: low
        weight: { developer: 4, community: null }
        tags: ["unimplemented-eval"]
        eval:
          method: file_exists
          target: "sbom.spdx.json"
          operator: eq
          value: "true"
        pass_score: 4
        remediation:
          summary: "Generate an SBOM at build time with `syft` or `docker sbom`."
          commands:
            - "syft $PRODSTARS_IMAGE -o spdx-json > sbom.spdx.json"
          docs_url: "https://github.com/anchore/syft"
---

# ProdStars: Docker security pack

A first-party ProdStars rule pack for containers built and run with Docker.
It scores 17 checks across four domains — image hygiene, runtime
configuration, secrets, and supply chain — and is intended to be **composed
into a larger product PRODSTARS.md**, not used standalone.

## Status

This pack is the first first-party tool-specific pack in the ProdStars
repository. It is authored against the v1.0 schema (`src/types.ts`) and is
structurally valid today, but **none of its checks are runnable
end-to-end yet**. Every check is tagged `unimplemented-eval` because it
depends on eval methods (`file_contains`, `file_exists`, `command`,
`semver`) and operators (`gt`, `not_contains`, `matches`, `not_matches`)
that are not yet implemented in `src/`.

Tracking issues:

- **This pack** (content): [#9 — First-party Docker security pack](https://github.com/schmug/prodstars/issues/9).
- **`pstar init --template docker` scaffolding**:
  [#10 — Implement `pstar init --template <name>`](https://github.com/schmug/prodstars/issues/10)
  (spec §7.3, TASKS.md P7-T08/T09).
- **Plugin loader for third-party packs**:
  [#11 — Plugin loader for third-party rule packs](https://github.com/schmug/prodstars/issues/11)
  (spec §11.2, TASKS.md P12-T01/T02).

Once Phase 3 (eval methods) lands, every check here should run unmodified.
Until then this pack doubles as a design target: it tells the operator
runner what it needs to support to be useful.

## How to use (once runnable)

```bash
pstar init --template docker     # copies this file to .prodstars/PRODSTARS.md
PRODSTARS_CONTAINER=my-app \
PRODSTARS_IMAGE=ghcr.io/me/my-app:1.2.3 \
  pstar eval
```

Runtime checks read the container under inspection from
`$PRODSTARS_CONTAINER`; supply-chain checks read the image reference from
`$PRODSTARS_IMAGE`. Both are required for the corresponding domains to
produce useful results.

## Composition

Most users will compose this pack into a product-level scorecard rather
than running it directly:

```yaml
# .prodstars/PRODSTARS.md
compose:
  - source: "https://raw.githubusercontent.com/schmug/prodstars/main/src/templates/docker/PRODSTARS.md"
    prefix: "docker"
    weight: 1.0
```

The `prefix` rewrites every inherited check ID, so a failed
`x-docker-image-003` shows up as `docker.x-docker-image-003` in the
product's report.

## Domain weights

| Domain | Weight | Rationale |
|---|---|---|
| `x-docker-image` | 1.0 | Baseline build hygiene; recoverable by rebuilding. |
| `x-docker-runtime` | 1.2 | Misconfiguration here breaks isolation at runtime. |
| `x-docker-secrets` | 1.5 | Leaked credentials are the highest-impact, lowest-effort failure mode. |
| `x-docker-supplychain` | 1.0 | Provenance and CVE posture; usually fixable by republishing. |

## Severity distribution

- **Critical** (4 checks): non-root USER, not privileged, no credential ENV, no .env COPY.
- **High** (4 checks): read-only rootfs, no `--cap-add=ALL`, no credential ARG, no HIGH/CRITICAL CVEs.
- **Medium** (5 checks): pin by digest, no `:latest`, memory limit, restart policy, image signed.
- **Low** (4 checks): HEALTHCHECK, .dockerignore, daemon >= 24, SBOM present.

Critical failures cap the overall rating per the spec's §4.5 critical-cap
rule, so a privileged container or a root user is enough on its own to
fail the pack regardless of how the rest of the checks score.
