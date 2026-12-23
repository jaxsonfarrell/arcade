# Account migration notes

The legacy database contains account records and per-player game visit history. It does not contain saved levels or scores. Account migration must preserve ownership and identity, avoid migrating sessions, and never expose legacy password hashes to a browser. Passwords cannot be recovered from hashes. A production migration must be verified before redirecting the original site.
