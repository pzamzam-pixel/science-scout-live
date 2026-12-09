# Science Scout Live

A multiplayer science racing game for Year 7. It includes 16 routes, 80 questions, four topic groups, and optional team scoring.

## Start on your computer

1. Install Node.js 20 or later.
2. Open a terminal in the unzipped project folder and run `npm start`.
3. Open `http://localhost:3000` in a browser. Use separate browser profiles or private windows to test as the teacher and as players.
4. For classroom play, everyone needs to open the same server. If your school network allows devices to reach one another, use the host computer's network address with port 3000. Test this with a second device before class.

## Publish on a Node.js host

This multiplayer edition needs a running Node.js server. Use one instance so the whole class reaches the same room. On a host such as Render, connect a repository containing this folder's contents, choose a Node web service, and set the build command to `npm install` and the start command to `npm start`. Use the service's public URL for the class. The server uses the host's `PORT` setting when present.

Keep the host service running during class. Rooms and scores are held in memory for the session and clear when the server restarts. The ZIP is an application package for Node.js hosting.

## Host a class race

1. Open the game and choose **Host a race**.
2. Share the six-digit code and the game URL, or select **Copy join link**.
3. Students join with nicknames. Choose a route. Tick **Team race** if you want automatic teams.
4. Choose **Start race**. The countdown starts on everyone's screen.
5. Watch the leaderboard. Use **End race** if you want to stop early, then **Open next lobby** to run another route with the same group.

Students change lanes with the left and right arrow keys or the buttons. They have five lives and cross checkpoints. At the end, they must have the key and answer all five questions correctly. The finishing time includes both the race and the quiz. Teams earn one point per correct answer and five points per finished player.

Students need a nickname only. The app has no student accounts, chat, or external analytics. The room supports up to 40 players. Use nicknames that are suitable for display to the whole class.
