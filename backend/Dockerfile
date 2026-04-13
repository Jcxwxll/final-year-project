# ============================================================
# Multi-stage Dockerfile for the Spring Boot backend.
#
# Stage 1 (build): Compiles the app with Maven, producing a fat JAR.
# Stage 2 (runtime): Copies only the JAR onto a slim JRE image.
#
# This keeps the final image small (~200MB) by excluding Maven, the
# JDK, and intermediate build artefacts from the shipped container.
# ============================================================

# ---------- Stage 1: Build ----------
FROM maven:3.9-eclipse-temurin-17 AS build

WORKDIR /app

# Copy pom.xml first and resolve dependencies - this layer gets cached
# across builds as long as dependencies don't change, dramatically
# speeding up rebuilds when only source code changes.
COPY pom.xml ./
RUN mvn dependency:go-offline -B

# Copy source and build (skipping tests - they can be run separately)
COPY src ./src
RUN mvn clean package -DskipTests -B

# ---------- Stage 2: Runtime ----------
FROM eclipse-temurin:17-jre

WORKDIR /app

# Copy just the built JAR from the build stage
COPY --from=build /app/target/*.jar app.jar

EXPOSE 8080

ENTRYPOINT ["java", "-jar", "/app/app.jar"]
