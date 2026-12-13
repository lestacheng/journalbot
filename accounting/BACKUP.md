# Offline accounting backups

Stop the entire JournalBot application, including accounting, the gateway, the bot and the WhatsApp bridge, before creating a backup. This prevents database and file changes during the snapshot. Keep all services stopped until the command completes. Do not run this tool against a live or shared data directory.

With Node 24 or newer, run:

```
node accounting/backup.mjs create /path/to/journalbot-data /path/to/new-backup
node accounting/backup.mjs restore /path/to/new-backup /path/to/new-restore
```

The data directory must contain `accounting.db` and `client-files/`. The output is private to the executing user. Creation snapshots SQLite, copies every file referenced by the database, and checks database integrity and file hashes. Missing files cause the operation to fail. Restore verifies the backup and stages a copy in a new directory; it never overwrites the live system.

To recover, keep all services stopped, preserve the existing data directory, and have an administrator replace the accounting database and client-files directory together with the verified staged copies. Restart and check sample books and documents. This tool does not back up user accounts, application settings or unrelated data, and does not schedule backups, encrypt them, or provide offsite storage. Store copies in a protected independent location and practise recovery regularly.
