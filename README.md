# Sewer Surfer

This Three.js port of the Unity game runs locally with Node.js and a WebGL 2 browser. Three.js 0.174.0 and the original artwork are included.

Run `npm start` in this directory and open [the game](http://127.0.0.1:8047/).

Steer with A/D or the left and right arrows. W or Up centers the tube. Hold S or Down to brake. At a fork, tap a direction to select a tunnel. W or Up selects the middle tunnel at a three-way fork. The bright green rim marks your choice. Find the shortest route through six forks to the exit.

On touchscreens, hold the left, middle, or right part of the view to steer.

Press Escape or P to pause or resume. Use the menu to adjust music volume and field of view. The music-note button mutes all audio during a ride.

Each fork previews its tunnels in stereo. The chosen instrument joins the mix and keeps playing through the rest of the run. The full arrangement fades out after two more bars at the exit. A new run advances the seed and clears the mix.
