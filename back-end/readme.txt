The back-end of your project will live in this directory.

You will most likely initiate the back-end Node.js/Express.js server by running the "npm init" command from within this directory.

Demo database seed (#146)

From back-end, run npm install and then npm run seed -- --dry-run to validate the
demo fixtures offline. To write them, set MONGODB_URI in back-end/.env to the
Atlas URI including the intended demo database name, then run npm run seed.
The script inserts the demo account, its closet items and wear history in a
transaction. Rerunning fills in missing fixtures and preserves existing records.
