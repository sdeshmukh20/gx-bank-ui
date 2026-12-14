#!/bin/sh
set -eu

CONTRACT_VERSION="1.0.0"
CONTRACT_JAR="gx-lib-api-account-${CONTRACT_VERSION}.jar"

mkdir -p contract src/api/generated
rm -rf src/api/generated/* contract/openapi 2>/dev/null || true

export JAVA_HOME="/Users/sdeshmukh/.sdkman/candidates/java/17.0.17-zulu"
export PATH="$JAVA_HOME/bin:$PATH"

mvn org.apache.maven.plugins:maven-dependency-plugin:3.8.1:copy \
  -Dartifact=com.gx:gx-lib-api-account:${CONTRACT_VERSION} \
  -DoutputDirectory=contract

cd contract
jar xf "${CONTRACT_JAR}"
cd ..

npx openapi-generator-cli generate \
  -g typescript-axios \
  -i contract/openapi/gx-api-account.yaml \
  -o src/api/generated \
  --additional-properties=supportsES6=true,npmName=gx-api-account-client,withSeparateModelsAndApi=true,apiPackage=api,modelPackage=models
