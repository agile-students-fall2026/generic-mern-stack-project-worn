# Worn

## Product Vision Statement

**For** fashion and cost conscious people, **who** want to ensure that they're making the most of their closet, **Worn is a** digital wardrobe tracker **that** shows the cost-per-wear of every item you own.

## Description

Worn is a digital wardrobe tracker that logs what you own and how often you wear it, then calculates cost-per-wear so you can see which purchases pay off. It is based online with distinct accounts per user so they can return to their digital wardrobe easily.

## Live Site

[http://167.99.7.213:3000/](http://167.99.7.213:3000/)

## Team

| Name                | GitHub                                             |
| ------------------- | -------------------------------------------------- |
| [Manasa Thumu]      | [@mt5135](https://github.com/mt5135)               |
| [Jamie Stuart]      | [@jamiestuartv](https://github.com/jamiestuartv)   |
| [Aashin Singhal]    | [@aashinsinghal](https://github.com/aashinsinghal) |
| [Chloe Chevin Jeon] | [@chevinjeon](https://github.com/chevinjeon)       |
| [Christopher Park]  | [@joomen10](https://github.com/joomen10)           |

## History

Worn started as a semester project for Agile Development at NYU. It came from a real life problem of not having any way of tracking our closets and making sure we were actually wearing the clothes we'd bought.

## Contributing

We welcome contributions. Please read [CONTRIBUTING.md](./CONTRIBUTING.md) for our workflow, coding standards, and how to submit changes.

## Building and Testing

### Front-end

React app built with Vite, Tailwind CSS, and React Router.

**Requirements:** Node.js 20 or newer.

```bash
cd front-end
npm install
npm run dev
```

The app will be available at the local URL Vite prints in the terminal (typically `http://localhost:5173`).

**Testing:** The front-end does not have automated tests yet. Back-end tests are described below.

### Back-end

Express.js server backed by MongoDB Atlas.

**Requirements:** Node.js 20.19 or newer.

**Environment variables:** the server reads its settings from `back-end/.env`, which is git-ignored and must never be committed. Create it from the template, then fill in the shared values (ask the team):

```bash
cd back-end
cp .env.example .env
```

| Variable      | What it is                                                          |
| ------------- | ------------------------------------------------------------------- |
| `MONGODB_URI` | MongoDB Atlas connection string, including the `worn` database name |
| `JWT_SECRET`  | Secret used to sign login tokens                                    |

The server exits with an error at startup if `MONGODB_URI` is missing.

```bash
cd back-end
npm install
npm start
```

The server runs at `http://localhost:3000`. To try a route, open `http://localhost:3000/api/health` in your browser.

To add the demo account and a sample closet to the database, run this once (it is safe to run again; it only adds what is missing):

```bash
cd back-end
npm run seed
```

Then log in with `demo@worn.app` and the password `password123`.

**Testing:** The back-end uses mocha and chai for unit tests.

```bash
cd back-end
npm test
```

This runs all the tests in `back-end/test/` and prints a code coverage table at the end.

Tests that need MongoDB use a separate `worn_test` database on the same cluster as `MONGODB_URI`, so they never change the app's data. To use a different database, set `MONGODB_URI_TEST` in `back-end/.env`. The tests refuse to run if that points at the app database.

### Running the whole app

The front-end gets its data from the back-end, so you need both running at the same time, in two separate terminals:

1. In the first terminal, start the back-end: `cd back-end`, then `npm start`
2. In the second terminal, start the front-end: `cd front-end`, then `npm run dev`
3. Open the URL Vite prints (typically `http://localhost:5173`)

## Deployment

The app runs in a Docker container on a Digital Ocean Droplet: [http://167.99.7.213:3000/](http://167.99.7.213:3000/)

The `Dockerfile` builds the front-end and runs the back-end, which serves it, so a single container runs on port 3000. `docker-compose.yml` loads the secrets from `back-end/.env` and keeps uploaded photos in a Docker volume named `uploads`, so they survive rebuilds, restarts and reboots.

### Run it locally with Docker

Requires [Docker Desktop](https://www.docker.com/products/docker-desktop/) and `back-end/.env` (see [Back-end](#back-end)).

```bash
docker compose up --build
```

Open `http://localhost:3000`. If port 3000 is already in use, run `HOST_PORT=3001 docker compose up --build` and open `http://localhost:3001` instead.

### First time setup on the Droplet

1. SSH into the Droplet (ask a teammate to add your public SSH key first):

   ```bash
   ssh root@167.99.7.213
   ```

2. Install Docker:

   ```bash
   curl -fsSL https://get.docker.com | sh
   ```

3. Clone the repository:

   ```bash
   git clone https://github.com/agile-students-fall2026/generic-mern-stack-project-worn.git
   cd generic-mern-stack-project-worn
   ```

4. Create `back-end/.env` with `MONGODB_URI` and `JWT_SECRET` (ask the team for the values). Never commit this file. The Droplet's IP address must be allowed in MongoDB Atlas Network Access.

5. Build and start the container:

   ```bash
   docker compose up -d --build
   ```

   It restarts on its own if it crashes or the Droplet reboots.

### Updating the live site

After changes are merged into `master`, SSH into the Droplet and run:

```bash
cd generic-mern-stack-project-worn
git pull
docker compose up -d --build
```

### Checking on it

```bash
docker compose ps                # should say "Up"
docker compose logs --tail 50    # recent server output
curl localhost:3000/api/health   # {"status":"ok"}
```