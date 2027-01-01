# Sewer Surfer

This Three.js port of the Unity game runs locally with Node.js and a WebGL 2 browser. Three.js 0.174.0 and the original artwork are included.

Run `npm start` in this directory and open [the game](http://127.0.0.1:8047/).

Steer with A/D or the left and right arrows. W or Up centers the tube. Hold S or Down to brake. At a fork, tap a direction to select a tunnel. W or Up selects the middle tunnel at a three-way fork. The bright green rim marks your choice. The exit appears after 30 minutes of active play.

On touchscreens, hold the left, middle, or right part of the view to steer.

Click or tap an enemy to shoot. Space fires at the center of the view. Cockroaches, spiders and mice are worth 10, 20 and 30 points respectively. Consecutive hits multiply those points up to 5×. A miss or more than five seconds between hits resets the combo. Every 10 meters adds one point. The browser saves your personal best.

Press Escape or P to pause or resume. Use the menu to adjust music volume and field of view. The music-note button mutes all audio during a ride.

The ride starts with sewer sounds. Entering the first chosen tunnel starts the music. Later forks preview their instruments in stereo. Each choice adds a new beat and an instrument. After five to seven choices, the mix fades into a new song at a different tempo. The final arrangement plays for two more bars at the exit. A new run advances the seed and clears the mix.
