# Two stages: the first has the JDK and Maven to compile; the second gets only the finished jar
# and a Java runtime, so the image that runs on the server is small and has no build tools in it.

FROM eclipse-temurin:21-jdk AS build
WORKDIR /app
# Copy only the build files first: Docker caches this layer, so dependencies are downloaded again
# only when pom.xml changes, not on every code change.
COPY mvnw pom.xml ./
COPY .mvn .mvn
RUN ./mvnw -B -q dependency:go-offline
COPY src src
# Tests already run in CI (they need Docker for Testcontainers, which isn't available here).
RUN ./mvnw -B -q package -DskipTests

FROM eclipse-temurin:21-jre
WORKDIR /app
# Run as an ordinary user, not root, so a bug in the app can't take over the container.
RUN useradd --system --uid 1001 app
COPY --from=build /app/target/*.jar app.jar
USER app
EXPOSE 8080
# Let Java use 75% of the container's memory limit (its default is only 25%).
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "app.jar"]
