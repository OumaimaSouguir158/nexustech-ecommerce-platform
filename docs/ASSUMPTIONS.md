# Assumptions register (IT Gate reconstruction)

| ID | Assumption | Default used | Impact |
|----|-----------|--------------|--------|
| A1 | Original stack details beyond Angular, Node.js, MongoDB are unknown. | Express 4, Mongoose 8, Node.js 20 LTS. | Reconstruction only. |
| A2 | Google login was connected to the flow in the original final code. | Backend accepts a Google profile at `POST /auth/google`. | ID-token verification is NOT implemented; required before production. |
| A3 | Original product images came from the internet. | `imageUrl` stores an external URL; no file upload. | Avoids unsafe-upload risk. |
| A4 | Payment was not confirmed in the original notes. | Not implemented. Order confirmation is by status change plus mock email. | No payment claims. |
| A5 | Email delivery provider unknown. | Mock logger. | Confirmation email is simulated. |
| A6 | Transactions require a MongoDB replica set. | Tests use mongodb-memory-server with one replica-set member. | Local dev needs a replica set. |
| A7 | Admin role assignment is not specified. | Seed script creates one demo admin. | Demo only. | 