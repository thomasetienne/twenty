# Run Twenty's web server on demand

This deployment uses the published Twenty image for three roles. The web service handles HTTP and can scale to zero. The continuously running worker processes Redis jobs. A one-shot prepare job upgrades a restored database and registers background jobs before either runtime starts serving it.

The Compose file is a local reference for an **existing database**. In the cloud, run the web service as an HTTP container, the worker as a continuously running service, and prepare as a one-shot release job. Use the same image digest for all three roles. PostgreSQL, Redis and S3-compatible object storage must outlive the containers. Follow the [standard Docker Compose setup](https://docs.twenty.com/developers/self-host/capabilities/docker-compose) to initialize a new workspace.

## Rehearse the upgrade and cutover

1. Take a consistent backup of PostgreSQL and the existing file store. Keep the existing Twenty encryption key and any legacy or fallback key securely available. For a rehearsal, restore into separate PostgreSQL, Redis and bucket resources. Block outbound integrations on the test instance.
2. With the destination web service and worker stopped, restore the database and copy the objects with their existing paths. Configure the [S3 storage settings](https://docs.twenty.com/developers/self-host/capabilities/setup#s3-storage) on all roles. For Cloudflare R2, use the bucket's S3-compatible endpoint. Keep database and Redis endpoints private. Inject credentials from the environment or a secret store.
3. Run preparation against the destination once. Its status must report the instance and all workspaces up to date before cutover.

   ```sh
   docker compose -f compose.yml run --rm prepare
   docker compose -f compose.yml up -d web worker
   ```

4. On the rehearsal instance, check health, sign-in, API calls and a test webhook. Verify linked records, open existing attachments, then verify the first request after a cold start against the sender's timeout.
5. At cutover, pause writes and take a fresh backup so changes made during the rehearsal move too. Keep the source and its pre-upgrade backup available through validation. Repoint traffic only after the new instance passes the checks. If you have to switch back after the new instance accepts writes, reconcile those writes first.

For the HTTP container, point the platform at `NODE_PORT` and use `/healthz` as a startup check. The worker does not need a public endpoint.
