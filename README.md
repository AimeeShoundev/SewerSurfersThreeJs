# Sewer Surfer

This Three.js port of the Unity game runs locally with Node.js and a WebGL 2 browser. Three.js 0.174.0 and the original artwork are included.

Run `npm start` in this directory and open [the game](http://127.0.0.1:8047/).

Steer with A/D or the left and right arrows. W or Up centers the tube. Hold S or Down to brake. At a fork, tap a direction to select a tunnel. W or Up selects the middle tunnel at a three-way fork. The bright green rim marks your choice. After 15 minutes of active play, the last tunnel opens into daylight.

Each of the six sections lasts about two and a half minutes. Choose a faster board, sharper steering or an extra shield at each waterfall. Ring tunnels are faster and pay 2× points. Slow tunnels pay ½× points and have snapping alligators. Forks and the opening passage pay the standard rate. The rate applies to new points only.

Steer through gems for 100 to 300 base points. A close pass earns 75 base points. A hit breaks your combo and costs 50 points for thrown trash, 100 for a trash island or clown, or 150 for an alligator bite. Shields block a hit. Your score stays at zero if you have no points left.

Clowns on inner tubes drift ahead of you for up to 18 seconds and throw trash. Shoot them with the water gun before they throw or steer away from the spot they aimed at.

Quiet tunnels give you time to line up shots. Some drops have sludge waterfalls pouring from the side pipes. Later sections have more rapids, shorter gaps between obstacles and faster throws. A rattling drain can signal a surprise clown attack.

Watch the drains for paper clowns. Most take two or three hits in the first half and three or four in the second half. Riders take one more hit. Each hit flashes the clown red and shows its cumulative damage beside it. Popping a balloon counts as a hit. The Ringmaster takes six hits in boss tunnels and eight at the exit. You can also ride between its hands.

On touchscreens, hold the left, middle, or right part of the view to steer.

On a WebXR headset, open the HTTPS game page and select Enter VR. Aim with a controller and pull the trigger to shoot. Use the thumbstick to steer, push up to center or down to brake. A or X pauses and resumes. On the upgrade screen, move the stick left, up or right to select an upgrade and pull the trigger to confirm.

Click or tap an enemy to shoot. Space fires at the center of the view. Cockroaches, spiders and mice are worth 10, 20 and 30 points respectively. Consecutive hits multiply those points up to 5×. A miss or more than five seconds between hits resets the combo. Every 10 meters adds one point. The browser saves your personal best.

Press Escape or P to pause or resume. Use the menu to adjust music volume and field of view. The music-note button mutes all audio during a ride.

The ride starts with sewer sounds. Entering the first chosen tunnel starts the music. Later forks preview their instruments in stereo. Each choice adds a new beat and an instrument. After five to seven choices, the mix fades into a new song at a different tempo. The final arrangement plays for two more bars at the exit. A new run advances the seed and clears the mix.
