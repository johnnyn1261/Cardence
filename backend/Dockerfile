# =============================================================================
# Cardence Backend - Multi-Stage Production Dockerfile
# =============================================================================

# WHY multi-stage: Separating build and runtime stages produces a final image
# that contains ONLY the JRE and the compiled JAR. Build tools (Maven, JDK
# compiler, source code) are discarded, reducing the image size from ~600MB
# to ~200MB and shrinking the attack surface.

# ---------------------------------------------------------------------------
# Stage 1: BUILD — Compile the application with Maven + JDK
# ---------------------------------------------------------------------------
# WHY maven base image: Using the official Maven image guarantees a working
# Maven installation without needing to bootstrap the Maven wrapper. This is
# more reliable in CI/CD and avoids wrapper script portability issues.
FROM maven:3.9-eclipse-temurin-21-alpine AS build

WORKDIR /app

# WHY copy pom.xml first: Docker layer caching means that if pom.xml hasn't
# changed, the expensive dependency download step is skipped on rebuild.
# This dramatically speeds up iterative builds during development.
COPY pom.xml ./
RUN mvn dependency:go-offline -B

# WHY copy src separately: Source code changes frequently. By copying it AFTER
# dependencies are cached, we only re-compile — not re-download the entire
# dependency tree — on each code change.
COPY src ./src
RUN mvn package -DskipTests -B

# ---------------------------------------------------------------------------
# Stage 2: PRODUCTION — Run with JRE only (no build tools)
# ---------------------------------------------------------------------------
# WHY eclipse-temurin JRE: Temurin is the community successor to AdoptOpenJDK,
# well-maintained and widely used. The JRE variant has no compiler or dev tools,
# reducing the image footprint and removing unnecessary binaries.
FROM eclipse-temurin:21-jre-alpine AS production

WORKDIR /app

# WHY copy only the JAR: Everything else (Maven cache, source code, test
# resources) stays in the build stage and never reaches the final image.
COPY --from=build /app/target/*.jar app.jar

# WHY EXPOSE 8080: Documents the port the Spring Boot app listens on.
# This is informational — the port must still be published at runtime via -p.
EXPOSE 8080

# WHY ENTRYPOINT over CMD: ENTRYPOINT makes this image behave like a single-
# purpose executable. Extra JVM flags can still be appended via CMD or docker
# run arguments (e.g., -Xmx512m).
ENTRYPOINT ["java", "-XX:+UseContainerSupport", "-XX:MaxRAMPercentage=75.0", "-XX:+ExitOnOutOfMemoryError", "-jar", "app.jar"]

