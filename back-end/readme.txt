The back-end of your project will live in this directory.

You will most likely initiate the back-end Node.js/Express.js server by running the "npm init" command from within this directory.

Demo database seed (#146)

From back-end, run npm install and then npm run seed -- --dry-run to validate the
demo fixtures offline. To write them, set MONGODB_URI in back-end/.env to the
Atlas URI including the intended demo database name, then run npm run seed.
The script inserts the demo account, its closet items and wear history in a
transaction. Rerunning fills in missing fixtures and preserves existing records.

Run the API from back-end with npm start after setting MONGODB_URI in .env.
The server connects before accepting requests. Use an Atlas database that
supports transactions for item, wear, and account changes. To run the live
persistence check, set MONGODB_URI_TEST to a separate test database or use the
default worn_test database on the configured cluster. Run
node --env-file=.env ./node_modules/mocha/bin/mocha.js --no-config test/mongoPersistence.test.js
from back-end. The test creates two temporary users and cleans up their data.
