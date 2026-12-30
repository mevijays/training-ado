# Module 5 labs: Software development and build tools

**Theory:** [Module 5](../theory/05-build-tools.md) · **Before you start:** [Lab 0](00-setup.md)

| Lab | Topic | Needs |
| --- | --- | --- |
| 5.1 | Java with Maven | Java, Maven |
| 5.2 | `pom.xml` and `settings.xml` | Java, Maven |
| 5.3 | Gradle | Docker |
| 5.4 | Artifact repository on your computer | Docker |
| 5.5 | Node.js and npm front end | Node.js |
| 5.6 | .NET and NuGet | .NET SDK or Docker |
| 5.7 | Dockerfile and images | Docker |
| 5.8 | Azure Container Registry 💰 | Azure |
| 5.9 | Docker Hub | Docker account |
| 5.10 | Harbor and a local registry | Docker |

All paths start in `~/az401-app`.

## Lab 5.1 Java with Maven

```bash
cd ~/az401-app/java-api && mvn -B clean verify
```

**Expected result:** 4 tests pass, *All coverage checks have been met*, and `target/app.jar` exists.

Look at each phase alone and see what appears in `target/`:

```bash
mvn -q clean && mvn -q compile && ls target && mvn -q test && ls target && mvn -q package && ls target
```

Set the version from outside, as a pipeline does:

```bash
mvn -q -B package -Drevision=1.2.3 && unzip -p target/app.jar META-INF/MANIFEST.MF | grep Implementation-Version
```

Run it, then open <http://localhost:8080/api/hello?name=Asha>:

```bash
APP_VERSION=1.2.3 java -jar target/app.jar
```

Stop with `Ctrl+C`.

**Break the coverage gate:** delete `HelloControllerTest.java` **and** the test `helloEndpointWorks`, then run `mvn -B clean verify`. (`clean` matters: old coverage data in `target` is added to the new data.) The build fails with *lines covered ratio is …, but expected minimum is 0.80*. Restore them with `git restore .`

## Lab 5.2 `pom.xml` and `settings.xml`

1. **What Maven really uses.** Your file has about 90 lines, the effective one has thousands:

   ```bash
   mvn -q help:effective-pom -Doutput=effective-pom.xml && wc -l pom.xml effective-pom.xml && rm effective-pom.xml
   ```

2. **Where a library comes from:**

   ```bash
   mvn dependency:tree -Dincludes=org.apache.tomcat.embed
   ```

3. **Unused and undeclared dependencies:** `mvn dependency:analyze`. Spring starters give false warnings. Read them with care.
4. **settings.xml.** Create a separate file, so that your own is not changed:

   ```xml
   <!-- file: demo-settings.xml -->
   <settings xmlns="http://maven.apache.org/SETTINGS/1.2.0">
     <servers>
       <server>
         <id>company-feed</id>
         <username>ci</username>
         <password>${env.FEED_TOKEN}</password>
       </server>
     </servers>
   </settings>
   ```

   ```bash
   FEED_TOKEN=demo mvn -s demo-settings.xml help:effective-settings
   ```

   **Expected result:** the server `company-feed` is listed and the password is hidden as `***`.

**Remember:** the `id` here must be the same as the repository `id` in `pom.xml`. Delete `demo-settings.xml` afterwards.

## Lab 5.3 Gradle

The Docker image contains Gradle, so nothing needs to be installed.

```bash
mkdir -p ~/gradle-lab/src/main/java ~/gradle-lab/src/test/java && cd ~/gradle-lab
```

```groovy
// file: build.gradle
plugins {
    id 'java'
}
repositories {
    mavenCentral()
}
dependencies {
    testImplementation platform('org.junit:junit-bom:5.13.4')
    testImplementation 'org.junit.jupiter:junit-jupiter'
    testRuntimeOnly 'org.junit.platform:junit-platform-launcher'
}
tasks.named('test') {
    useJUnitPlatform()
}
```

```bash
echo "rootProject.name = 'gradle-lab'" > settings.gradle && echo 'public class Calc { static int add(int a, int b) { return a + b; } }' > src/main/java/Calc.java
```

```java
// file: src/test/java/CalcTest.java
import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

class CalcTest {
    @Test
    void adds() {
        assertEquals(5, Calc.add(2, 3));
    }
}
```

```bash
docker run --rm -v "$PWD":/app -w /app gradle:jdk21 sh -c "gradle --no-daemon wrapper && ./gradlew --no-daemon build && ./gradlew --no-daemon build"
```

**Expected result:** the second build reports the tasks as *up-to-date*. That is the incremental build.

**Compare:** which lines of `build.gradle` match `<dependency>`, `<plugin>` and the lifecycle of Maven?

## Lab 5.4 Artifact repository on your computer

**Goal:** publish a library and use it, without a cloud service. The Azure Artifacts version is [Lab 8.4](08-package-management.md#lab-84-maven).

1. A folder can be a Maven repository:

   ```bash
   mkdir -p ~/lib-lab/src/main/java/com/contoso/text && cd ~/lib-lab && echo 'package com.contoso.text; public class Greeter { public static String greet(String n) { return "Hi " + n; } }' > src/main/java/com/contoso/text/Greeter.java
   ```

   ```xml
   <!-- file: pom.xml -->
   <project xmlns="http://maven.apache.org/POM/4.0.0">
     <modelVersion>4.0.0</modelVersion>
     <groupId>com.contoso</groupId>
     <artifactId>text-lib</artifactId>
     <version>1.0.0</version>
     <properties>
       <maven.compiler.release>17</maven.compiler.release>
       <project.build.sourceEncoding>UTF-8</project.build.sourceEncoding>
     </properties>
     <distributionManagement>
       <repository>
         <id>local-folder</id>
         <url>file://${user.home}/maven-repo</url>
       </repository>
     </distributionManagement>
   </project>
   ```

2. Publish and look at the result:

   ```bash
   mvn -B -q deploy && find ~/maven-repo -type f
   ```

   **Expected result:** jar, pom, checksums and `maven-metadata.xml` under `com/contoso/text-lib`.
3. Change the text in `Greeter.java` and run `mvn deploy` again **with the same version**. A folder allows it. Why is that dangerous? Two people with version 1.0.0 now have different code. Azure Artifacts rejects the second upload.

## Lab 5.5 Node.js and npm front end

```bash
cd ~/az401-app/react-web && npm ci && npm run test:ci && npm run build && ls -R dist
```

1. **Preview:** `npm run preview` and open the address. The page shows *Environment: local*.
2. **Build once, configure later.** Change the *built* output, not the source:

   ```bash
   echo '{ "environment": "staging", "version": "42" }' > dist/config.json
   ```

   Reload: *Environment: staging*. The same build works in another environment.
3. **`npm ci` protects you.** Change a version in `package.json` by hand and run `npm ci`. It stops, because the lock file does not match. Restore with `git restore package.json`.
4. **What is old, what is vulnerable?**

   ```bash
   npm outdated; npm audit
   ```

   Do the same in `../node-api`. If `npm audit` reports something, answer: is it in production or only in development (`npm audit --omit=dev`)? Does the suggested fix break anything?

## Lab 5.6 .NET and NuGet

```bash
mkdir -p ~/dotnet-lab && cd ~/dotnet-lab && dotnet new sln -n Shop && dotnet new classlib -n Shop.Pricing -o src/Shop.Pricing && dotnet new xunit -n Shop.Tests -o tests/Shop.Tests && dotnet add tests/Shop.Tests reference src/Shop.Pricing && dotnet sln add tests/Shop.Tests && dotnet sln list
```

**Expected result:** the list shows **both** projects. Current SDKs also add the projects that a project references, so you add only the test project. Adding both by hand fails with *already contains a project*. With an older SDK, add `src/Shop.Pricing` as well. Always check the list: an empty solution builds "successfully".

```csharp
// file: src/Shop.Pricing/Class1.cs
namespace Shop.Pricing;

public static class Discount
{
    public static decimal Apply(decimal price, int percent) =>
        percent is < 0 or > 100
            ? throw new ArgumentOutOfRangeException(nameof(percent))
            : price * (100 - percent) / 100;
}
```

```csharp
// file: tests/Shop.Tests/UnitTest1.cs
using Shop.Pricing;
using Xunit;

namespace Shop.Tests;

public class DiscountTests
{
    [Fact]
    public void Applies_percent() => Assert.Equal(75m, Discount.Apply(100m, 25));

    [Fact]
    public void Rejects_more_than_100() =>
        Assert.Throws<ArgumentOutOfRangeException>(() => Discount.Apply(1m, 101));
}
```

```bash
dotnet restore && dotnet build -c Release --no-restore && dotnet test -c Release --no-build
```

**Expected result:** 2 tests pass.

Create a package and look inside. A `.nupkg` is a ZIP file:

```bash
dotnet pack src/Shop.Pricing -c Release -p:PackageVersion=1.0.0 -o out && unzip -l out/Shop.Pricing.1.0.0.nupkg
```

Use it from a folder source:

```bash
dotnet new console -n Shop.App -o app && dotnet add app package Shop.Pricing --version 1.0.0 --source "$PWD/out" && dotnet list app package
```

**Safe sources.** This file sends `Shop.*` only to your own source. An attacker's public package with the same name is never used:

```xml
<!-- file: nuget.config -->
<?xml version="1.0" encoding="utf-8"?>
<configuration>
  <packageSources>
    <clear />
    <add key="nuget.org" value="https://api.nuget.org/v3/index.json" />
    <add key="local" value="./out" />
  </packageSources>
  <packageSourceMapping>
    <packageSource key="nuget.org">
      <package pattern="*" />
    </packageSource>
    <packageSource key="local">
      <package pattern="Shop.*" />
    </packageSource>
  </packageSourceMapping>
</configuration>
```

Remove the comment line, because `<?xml` must be the first line. Test with `dotnet restore app --force`.

## Lab 5.7 Dockerfile and images

1. **Build and run:**

   ```bash
   cd ~/az401-app/node-api && docker build -t node-api:1.0.0 . && docker run -d --rm --name api -p 8080:8080 -e APP_VERSION=1.0.0 node-api:1.0.0 && sleep 2 && curl localhost:8080
   ```

2. **Inspect:**

   ```bash
   docker exec api id && docker history node-api:1.0.0 --format '{{.Size}}\t{{.CreatedBy}}' | head && docker logs api && docker stop api
   ```

   `uid=1000`: the process does not run as root.
3. **Layer cache.** Change one character in `src/app.js` and build again. `npm ci` shows `CACHED`. Now change `package.json` and build again: it runs. That is why the dependency files are copied first.
4. **Compare sizes:**

   ```dockerfile
   # file: Dockerfile.naive
   FROM node:24
   COPY . /app
   WORKDIR /app
   RUN npm install
   CMD ["node", "src/server.js"]
   ```

   ```bash
   docker build -q -f Dockerfile.naive -t node-api:naive . && docker images node-api
   ```

5. **Never put a secret in a build argument.** See for yourself:

   ```bash
   printf 'FROM alpine\nARG TOKEN\nRUN echo "using a token"\n' | docker build -q -t leaky --build-arg TOKEN=my-secret - && docker history --no-trunc leaky | grep my-secret
   ```

   The value is visible to everybody who has the image. The right way:

   ```bash
   printf 'FROM alpine\nRUN --mount=type=secret,id=token test -s /run/secrets/token && echo "secret was available"\n' > /tmp/Dockerfile.secret && echo my-secret > /tmp/token.txt && docker build -q -t safe --secret id=token,src=/tmp/token.txt -f /tmp/Dockerfile.secret /tmp && docker history --no-trunc safe | grep -c my-secret; rm /tmp/token.txt
   ```

   **Expected result:** `0`.
6. **Java image.** The jar must exist first:

   ```bash
   cd ../java-api && mvn -q -B verify && docker build -t hello-api:1.0.0 . && docker run --rm -p 8080:8080 -m 512m hello-api:1.0.0
   ```

7. **Scan for known vulnerabilities:**

   ```bash
   docker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy:latest image --severity HIGH,CRITICAL --ignore-unfixed node-api:1.0.0
   ```

   Now scan `node-api:naive` and compare. Most findings come from tools in the base image that the app never uses. Look at the `RUN apk upgrade … rm -rf …` line in the Dockerfile to see how the first image avoids them.

## Lab 5.8 Azure Container Registry 💰

A Basic registry costs a small daily amount. Delete it after the lab.

```bash
ACR=acraz401$RANDOM && az acr create --resource-group rg-az401 --name $ACR --sku Basic --admin-enabled false --query loginServer -o tsv
```

**A. Push with your Entra sign-in:**

```bash
az acr login --name $ACR && docker tag node-api:1.0.0 $ACR.azurecr.io/node-api:1.0.0 && docker push $ACR.azurecr.io/node-api:1.0.0
```

> On a computer with an ARM processor (Apple silicon), images are built for ARM. AKS nodes and App Service usually need x64: add `--platform linux/amd64` to `docker build`.

**B. Build in Azure, without Docker:**

```bash
az acr build --registry $ACR --image node-api:1.0.1 ~/az401-app/node-api
```

If your subscription does not allow ACR Tasks (*TasksOperationsNotAllowed*), use method A.

**C. Look and clean:**

```bash
az acr repository show-tags --name $ACR --repository node-api --output table
```

```bash
az acr run --registry $ACR --cmd "acr purge --filter 'node-api:.*' --ago 30d --keep 5 --dry-run" /dev/null
```

**D. Protect a release from changes:**

```bash
az acr repository update --name $ACR --image node-api:1.0.0 --write-enabled false --query changeableAttributes
```

Try to push `1.0.0` again: it is refused.

**E. Clean up:**

```bash
az acr delete --name $ACR --yes
```

## Lab 5.9 Docker Hub

1. Create a repository and a **personal access token** with *Read & Write* (Account settings → Personal access tokens). Enter it yourself when the command asks:

   ```bash
   docker login -u <docker-user>
   ```

2. Push:

   ```bash
   docker tag node-api:1.0.0 <docker-user>/node-api:1.0.0 && docker push <docker-user>/node-api:1.0.0
   ```

   The default visibility of a new repository is **public**. Do not push private code.
3. **Use it in a pipeline:** Project settings → Service connections → **Docker Registry → Docker Hub**, name `dockerhub`.

   ```yaml
   # file: pipelines/dockerhub.yml
   trigger: none

   pool:
     vmImage: ubuntu-latest

   steps:
     - task: Docker@2
       displayName: Build and push
       inputs:
         containerRegistry: dockerhub
         repository: my-docker-user/node-api
         command: buildAndPush
         Dockerfile: node-api/Dockerfile
         buildContext: node-api
         tags: |
           $(Build.BuildId)
   ```

4. **Pull limits.** Hosted agents share addresses, so anonymous pulls can fail with `toomanyrequests`. Sign in before you pull, or copy base images into your ACR:

   ```bash
   az acr import --name <acr> --source docker.io/library/node:24-alpine --image base/node:24-alpine
   ```

## Lab 5.10 Harbor and a local registry

**A. The smallest registry:**

```bash
docker run -d --rm -p 5001:5000 --name registry registry:3 && docker tag node-api:1.0.0 localhost:5001/node-api:1.0.0 && docker push localhost:5001/node-api:1.0.0 && curl -s localhost:5001/v2/_catalog
```

**Expected result:** `{"repositories":["node-api"]}`. It has no users, no scanning and no user interface. Harbor adds those.

```bash
docker stop registry
```

**B. Harbor.** Use a Linux VM with 4 GB of memory or a Kubernetes cluster:

```bash
helm repo add harbor https://helm.goharbor.io && helm install harbor harbor/harbor --namespace harbor --create-namespace --set expose.type=clusterIP --set expose.tls.enabled=false --set externalURL=http://localhost:8080
```

```bash
kubectl -n harbor port-forward svc/harbor 8080:80
```

Open <http://localhost:8080>. The user is `admin`; the start password is in the [chart documentation](https://github.com/goharbor/harbor-helm). **Change it at once.** This set-up has no TLS and is only for a local test.

1. Create a project `labs` and turn on **Automatically scan images on push**.
2. Create a **robot account** with push and pull rights for `labs`. Pipelines use this, not a person's account.
3. Push an image, look at the scan result, then turn on **Prevent vulnerable images from running** and try to pull it.
4. In Azure DevOps create a service connection **Docker Registry → Others** with the robot account. A hosted agent must be able to reach the address; otherwise use a self-hosted agent.

**Decide:** which registry fits an on-premises factory without internet, a small open-source tool, and an AKS application?

<details><summary>Suggested answer</summary>Harbor; Docker Hub or ghcr.io; ACR.</details>

## Clean up

```bash
rm -rf ~/gradle-lab ~/lib-lab ~/maven-repo ~/dotnet-lab && docker image rm -f node-api:naive leaky safe
```
