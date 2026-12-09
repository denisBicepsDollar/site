import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import yaml from 'yaml';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const read = (path) => readFileSync(resolve(root, path), 'utf8');
const compose = yaml.parse(read('docker-compose.yml'));

describe('Production deployment configuration', () => {
  it('builds each current workspace from the root and uses a separate migration target', () => {
    for (const [service, dockerfile] of Object.entries({api: 'apps/api/Dockerfile', migrate: 'apps/api/Dockerfile', web: 'apps/web/Dockerfile', nginx: 'infra/nginx/Dockerfile'})) {
      const build = compose.services[service].build;
      assert.equal(build.context, '.');
      assert.equal(build.dockerfile, dockerfile);
      assert.ok(existsSync(resolve(root, dockerfile)));
      assert.match(read(dockerfile), /npm ci/);
    }
    assert.equal(compose.services.api.build.target, 'runtime');
    assert.equal(compose.services.migrate.build.target, 'migrate');
    assert.deepEqual(compose.services.migrate.profiles, ['tools']);
  });
  it('keeps DB and uploads persistent without running the development seed', () => {
    assert.ok(compose.services.db.volumes.includes('./pgdata:/var/lib/postgresql/data'));
    assert.ok(compose.services.api.volumes.includes('product_images:/app/apps/api/uploads/admin-products'));
    assert.ok(!compose.services.db.volumes.some(v => /docker-entrypoint-initdb|seed\.sql/.test(v)));
    assert.ok(compose.volumes.product_images !== undefined);
  });
  it('requires credentials and correctly wires internal and build-time environment', () => {
    const {api, db, web, migrate} = compose.services;
    for (const key of ['POSTGRES_USER', 'POSTGRES_PASSWORD', 'POSTGRES_DB']) assert.match(db.environment[key], /:\?/);
    for (const key of ['CONNECTION_STRING', 'SECRET_KEY']) assert.match(api.environment[key], /:\?/);
    assert.equal(migrate.environment.CONNECTION_STRING, api.environment.CONNECTION_STRING);
    assert.equal(web.environment.BACKEND_URL, 'http://api:3000');
    assert.ok(web.build.args.NEXT_PUBLIC_SITE_URL);
    assert.ok(web.build.args.NEXT_PUBLIC_DADATA_TOKEN);
    const env = read('.env.example');
    for (const variable of ['POSTGRES_USER', 'POSTGRES_PASSWORD', 'POSTGRES_DB', 'CONNECTION_STRING', 'SECRET_KEY', 'NEXT_PUBLIC_SITE_URL', 'NEXT_PUBLIC_DADATA_TOKEN', 'POCHTA_FROM_INDEX']) assert.match(env, new RegExp(`^${variable}=`, 'm'));
    assert.doesNotMatch(env, /^COMPOSE_FILE=/m);
  });
  it('routes Next handlers to web while keeping admin APIs and uploaded images on Express', () => {
    for (const config of ['infra/nginx/nginx.conf', 'infra/nginx/nginx.dev.conf', 'infra/nginx/nginx.ci.conf']) {
      const text = read(config);
      assert.match(text, /location \^~ \/api\/v1\/\s*\{\s*proxy_pass http:\/\/api_backend/);
      assert.match(text, /location \/\s*\{\s*proxy_pass http:\/\/web_frontend/);
      assert.match(text, /location \^~ \/api\/\s*\{\s*proxy_pass http:\/\/api_backend/);
      assert.match(text, /try_files \$uri \$uri\/ \/index\.html/);
      assert.match(text, /client_max_body_size 10m/);
    }
  });
  it('keeps the isolated Docker smoke test away from production data and ports', () => {
    const smoke = yaml.parse(read('tests/docker/compose.smoke.yml'));
    assert.ok(smoke.services.db.volumes.includes('smoke_db:/var/lib/postgresql/data'));
    assert.ok(smoke.services.api.volumes.includes('smoke_images:/app/apps/api/uploads/admin-products'));
    assert.ok(smoke.services.nginx.ports.every(port => port.startsWith('127.0.0.1:')));
    assert.equal(smoke.services.api.build.dockerfile, compose.services.api.build.dockerfile);
    assert.equal(smoke.services.web.build.dockerfile, compose.services.web.build.dockerfile);
    assert.equal(smoke.services.nginx.build.dockerfile, compose.services.nginx.build.dockerfile);
    assert.ok(smoke.services.nginx.volumes.includes('../../infra/nginx/nginx.conf:/etc/nginx/nginx.conf:ro'));
    for (const service of Object.values(smoke.services)) {
      for (const volume of service.volumes ?? []) assert.doesNotMatch(volume, /\.\/pgdata|\.\/storage|infra\/nginx\/certs/);
    }
    assert.match(read('tests/docker/smoke.sh'), /docker compose -p "\$project"/);
  });
  it('keeps TLS in production and HTTP overrides explicit', () => {
    assert.match(read('infra/nginx/nginx.conf'), /listen 443 ssl/);
    assert.match(read('infra/nginx/nginx.conf'), /return 301 https:/);
    assert.ok(compose.services.nginx.volumes.includes('./infra/nginx/certs:/etc/letsencrypt:ro'));
    for (const file of ['docker-compose.dev.yml', 'docker-compose.ci.yml']) {
      const override = yaml.parse(read(file));
      assert.ok(override.services.nginx.volumes.some(v => v.endsWith(':/etc/nginx/nginx.conf:ro')));
    }
    assert.doesNotMatch(read('deploy.sh'), /git\s+reset|docker compose down|volume rm/);
  });
});
