/**
 * GÉNÉRÉ par scripts/build-exercise-info.mjs — ne pas modifier à la main.
 * Source : free-exercise-db (https://github.com/yuhonas/free-exercise-db), données texte
 * dans le domaine public (Unlicense). Les images de cette base ne sont PAS reprises.
 */
import type { Muscle } from './types';

export interface ExerciseInfoData {
  /** Étapes d'exécution (anglais). */
  steps: string[];
  /** Muscles secondaires. */
  secondary: Muscle[];
  level: 'beginner' | 'intermediate' | 'expert' | null;
  mechanic: 'compound' | 'isolation' | null;
}

export const INFO_BY_NAME: Record<string, ExerciseInfoData> = {
 "Bench press": {
  "steps": [
   "Lie back on a flat bench. Using a medium width grip (a grip that creates a 90-degree angle in the middle of the movement between the forearms and the upper arms), lift the bar from the rack and hold it straight over you with your arms locked. This will be your starting position.",
   "From the starting position, breathe in and begin coming down slowly until the bar touches your middle chest.",
   "After a brief pause, push the bar back to the starting position as you breathe out. Focus on pushing the bar using your chest muscles. Lock your arms and squeeze your chest in the contracted position at the top of the motion, hold for a second and then start coming down slowly again. Tip: Ideally, lowering the weight should take about twice as long as raising it.",
   "Repeat the movement for the prescribed amount of repetitions.",
   "When you are done, place the bar back in the rack."
  ],
  "secondary": [
   "front_delts",
   "triceps"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Incline bench press": {
  "steps": [
   "Lie back on an incline bench. Using a medium-width grip (a grip that creates a 90-degree angle in the middle of the movement between the forearms and the upper arms), lift the bar from the rack and hold it straight over you with your arms locked. This will be your starting position.",
   "As you breathe in, come down slowly until you feel the bar on you upper chest.",
   "After a second pause, bring the bar back to the starting position as you breathe out and push the bar using your chest muscles. Lock your arms in the contracted position, squeeze your chest, hold for a second and then start coming down slowly again. Tip: it should take at least twice as long to go down than to come up.",
   "Repeat the movement for the prescribed amount of repetitions.",
   "When you are done, place the bar back in the rack."
  ],
  "secondary": [
   "front_delts",
   "triceps"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Decline bench press": {
  "steps": [
   "Secure your legs at the end of the decline bench and slowly lay down on the bench.",
   "Using a medium width grip (a grip that creates a 90-degree angle in the middle of the movement between the forearms and the upper arms), lift the bar from the rack and hold it straight over you with your arms locked. The arms should be perpendicular to the floor. This will be your starting position. Tip: In order to protect your rotator cuff, it is best if you have a spotter help you lift the barbell off the rack.",
   "As you breathe in, come down slowly until you feel the bar on your lower chest.",
   "After a second pause, bring the bar back to the starting position as you breathe out and push the bar using your chest muscles. Lock your arms and squeeze your chest in the contracted position, hold for a second and then start coming down slowly again. Tip: It should take at least twice as long to go down than to come up).",
   "Repeat the movement for the prescribed amount of repetitions.",
   "When you are done, place the bar back in the rack."
  ],
  "secondary": [
   "front_delts",
   "triceps"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Smith machine bench press": {
  "steps": [
   "Place a flat bench underneath the smith machine. Now place the barbell at a height that you can reach when lying down and your arms are almost fully extended. Once the weight you need is selected, lie down on the flat bench. Using a pronated grip that is wider than shoulder width, unlock the bar from the rack and hold it straight over you with your arms locked. This will be your starting position.",
   "As you breathe in, come down slowly until you feel the bar on your middle chest.",
   "After a second pause, bring the bar back to the starting position as you breathe out and push the bar using your chest muscles. Lock your arms in the contracted position, hold for a second and then start coming down slowly again. Tip: It should take at least twice as long to go down than to come up.",
   "Repeat the movement for the prescribed amount of repetitions.",
   "When you are done, lock the bar back in the rack."
  ],
  "secondary": [
   "front_delts",
   "triceps"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Incline dumbbell press": {
  "steps": [
   "Lie back on an incline bench with a dumbbell in each hand atop your thighs. The palms of your hands will be facing each other.",
   "Then, using your thighs to help push the dumbbells up, lift the dumbbells one at a time so that you can hold them at shoulder width.",
   "Once you have the dumbbells raised to shoulder width, rotate your wrists forward so that the palms of your hands are facing away from you. This will be your starting position.",
   "Be sure to keep full control of the dumbbells at all times. Then breathe out and push the dumbbells up with your chest.",
   "Lock your arms at the top, hold for a second, and then start slowly lowering the weight. Tip Ideally, lowering the weights should take about twice as long as raising them.",
   "Repeat the movement for the prescribed amount of repetitions.",
   "When you are done, place the dumbbells back on your thighs and then on the floor. This is the safest manner to release the dumbbells."
  ],
  "secondary": [
   "front_delts",
   "triceps"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Dumbbell bench press": {
  "steps": [
   "Lie down on a flat bench with a dumbbell in each hand resting on top of your thighs. The palms of your hands will be facing each other.",
   "Then, using your thighs to help raise the dumbbells up, lift the dumbbells one at a time so that you can hold them in front of you at shoulder width.",
   "Once at shoulder width, rotate your wrists forward so that the palms of your hands are facing away from you. The dumbbells should be just to the sides of your chest, with your upper arm and forearm creating a 90 degree angle. Be sure to maintain full control of the dumbbells at all times. This will be your starting position.",
   "Then, as you breathe out, use your chest to push the dumbbells up. Lock your arms at the top of the lift and squeeze your chest, hold for a second and then begin coming down slowly. Tip: Ideally, lowering the weight should take about twice as long as raising it.",
   "Repeat the movement for the prescribed amount of repetitions of your training program."
  ],
  "secondary": [
   "front_delts",
   "triceps"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Decline dumbbell press": {
  "steps": [
   "Secure your legs at the end of the decline bench and lie down with a dumbbell on each hand on top of your thighs. The palms of your hand will be facing each other.",
   "Once you are laying down, move the dumbbells in front of you at shoulder width.",
   "Once at shoulder width, rotate your wrists forward so that the palms of your hands are facing away from you. This will be your starting position.",
   "Bring down the weights slowly to your side as you breathe out. Keep full control of the dumbbells at all times. Tip: Throughout the motion, the forearms should always be perpendicular to the floor.",
   "As you breathe out, push the dumbbells up using your pectoral muscles. Lock your arms in the contracted position, squeeze your chest, hold for a second and then start coming down slowly. Tip: It should take at least twice as long to go down than to come up..",
   "Repeat the movement for the prescribed amount of repetitions of your training program."
  ],
  "secondary": [
   "front_delts",
   "triceps"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Chest press machine": {
  "steps": [
   "Load an appropriate weight onto the pins and adjust the seat for your height. The handles should be near the bottom or middle of the pectorals at the beginning of the motion.",
   "Your chest and head should be up and your shoulder blades retracted. This will be your starting position.",
   "Press the handles forward by extending through the elbow.",
   "After a brief pause at the top, return the weight just above the start position, keeping tension on the muscles by not returning the weight to the stops until the set is complete."
  ],
  "secondary": [
   "front_delts",
   "triceps"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Incline chest press machine": {
  "steps": [
   "Load an appropriate weight onto the pins and adjust the seat for your height. The handles should be near the top of the pectorals at the beginning of the motion. Your chest and head should be up and your shoulder blades retracted. This will be your starting position.",
   "Press the handles forward by extending through the elbow.",
   "After a brief pause at the top, return the weight just above the start position, keeping tension on the muscles by not returning the weight to the stops until the set is complete."
  ],
  "secondary": [
   "front_delts",
   "triceps"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Butterfly": {
  "steps": [
   "Sit on the machine with your back flat on the pad.",
   "Take hold of the handles. Tip: Your upper arms should be positioned parallel to the floor; adjust the machine accordingly. This will be your starting position.",
   "Push the handles together slowly as you squeeze your chest in the middle. Breathe out during this part of the motion and hold the contraction for a second.",
   "Return back to the starting position slowly as you inhale until your chest muscles are fully stretched.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Cable fly": {
  "steps": [
   "To get yourself into the starting position, place the pulleys on a high position (above your head), select the resistance to be used and hold the pulleys in each hand.",
   "Step forward in front of an imaginary straight line between both pulleys while pulling your arms together in front of you. Your torso should have a small forward bend from the waist. This will be your starting position.",
   "With a slight bend on your elbows in order to prevent stress at the biceps tendon, extend your arms to the side (straight out at both sides) in a wide arc until you feel a stretch on your chest. Breathe in as you perform this portion of the movement. Tip: Keep in mind that throughout the movement, the arms and torso should remain stationary; the movement should only occur at the shoulder joint.",
   "Return your arms back to the starting position as you breathe out. Make sure to use the same arc of motion used to lower the weights.",
   "Hold for a second at the starting position and repeat the movement for the prescribed amount of repetitions."
  ],
  "secondary": [
   "front_delts"
  ],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Bench cable fly": {
  "steps": [
   "Position a flat bench between two low pulleys so that when you are laying on it, your chest will be lined up with the cable pulleys.",
   "Lay flat on the bench and keep your feet on the ground.",
   "Have someone hand you the handles on each hand. You will grab each single handle attachment with a palms up grip.",
   "Extend your arms by your side with a slight bend on your elbows. Tip: You will keep this bend constant through the whole movement. Your arms should be parallel to the floor. This is your starting position.",
   "Now start lifting the arms in a semi-circle motion directly in front of you by pulling the cables together until both hands meet at the top of the movement. Squeeze your chest as you perform this motion and breathe out during this movement. Also, hold the contraction for a second at the top. Tip: When performed correctly, at the top position of this movement, your arms should be perpendicular to your torso and the floor touching above your chest.",
   "Slowly come back to the starting position.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "intermediate",
  "mechanic": "isolation"
 },
 "Single arm cable fly": {
  "steps": [
   "Begin by moving the pulleys to the high position, select the resistance to be used, and take a handle in each hand.",
   "Step forward in front of both pulleys with your arms extended in front of you, bringing your hands together. Your head and chest should be up as you lean forward, while your feet should be staggered. This will be your starting position.",
   "Keeping your left arm in place, allow your right arm to extend out to the side, maintaining a slight bend at the elbow. The right arm should be perpendicular to the body at approximately shoulder level.",
   "Return your arm back to the starting position by pulling your hand back to the midline of the body.",
   "Hold for a second at the starting position and repeat the movement on the opposite side. Continue alternating back and forth for the prescribed number of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Cable crossover": {
  "steps": [
   "To get yourself into the starting position, place the pulleys on a high position (above your head), select the resistance to be used and hold the pulleys in each hand.",
   "Step forward in front of an imaginary straight line between both pulleys while pulling your arms together in front of you. Your torso should have a small forward bend from the waist. This will be your starting position.",
   "With a slight bend on your elbows in order to prevent stress at the biceps tendon, extend your arms to the side (straight out at both sides) in a wide arc until you feel a stretch on your chest. Breathe in as you perform this portion of the movement. Tip: Keep in mind that throughout the movement, the arms and torso should remain stationary; the movement should only occur at the shoulder joint.",
   "Return your arms back to the starting position as you breathe out. Make sure to use the same arc of motion used to lower the weights.",
   "Hold for a second at the starting position and repeat the movement for the prescribed amount of repetitions."
  ],
  "secondary": [
   "front_delts"
  ],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Seated dip machine": {
  "steps": [
   "Sit securely in a dip machine, select the weight and firmly grasp the handles.",
   "Now keep your elbows in at your sides in order to place emphasis on the triceps. The elbows should be bent at a 90 degree angle.",
   "As you contract the triceps, extend your arms downwards as you exhale. Tip: At the bottom of the movement, focus on keeping a little bend in your arms to keep tension on the triceps muscle.",
   "Now slowly let your arms come back up to the starting position as you inhale.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [
   "triceps",
   "front_delts"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Dips": {
  "steps": [
   "For this exercise you will need access to parallel bars. To get yourself into the starting position, hold your body at arms length (arms locked) above the bars.",
   "While breathing in, lower yourself slowly with your torso leaning forward around 30 degrees or so and your elbows flared out slightly until you feel a slight stretch in the chest.",
   "Once you feel the stretch, use your chest to bring your body back to the starting position as you breathe out. Tip: Remember to squeeze the chest at the top of the movement for a second.",
   "Repeat the movement for the prescribed amount of repetitions."
  ],
  "secondary": [
   "front_delts",
   "triceps"
  ],
  "level": "intermediate",
  "mechanic": "compound"
 },
 "Push-up": {
  "steps": [
   "Lie on the floor face down and place your hands about 36 inches apart while holding your torso up at arms length.",
   "Next, lower yourself downward until your chest almost touches the floor as you inhale.",
   "Now breathe out and press your upper body back up to the starting position while squeezing your chest.",
   "After a brief pause at the top contracted position, you can begin to lower yourself downward again for as many repetitions as needed."
  ],
  "secondary": [
   "front_delts",
   "triceps"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Lat pulldown": {
  "steps": [
   "Sit down on a pull-down machine with a wide bar attached to the top pulley. Make sure that you adjust the knee pad of the machine to fit your height. These pads will prevent your body from being raised by the resistance attached to the bar.",
   "Grab the bar with the palms facing forward using the prescribed grip. Note on grips: For a wide grip, your hands need to be spaced out at a distance wider than shoulder width. For a medium grip, your hands need to be spaced out at a distance equal to your shoulder width and for a close grip at a distance smaller than your shoulder width.",
   "As you have both arms extended in front of you holding the bar at the chosen grip width, bring your torso back around 30 degrees or so while creating a curvature on your lower back and sticking your chest out. This is your starting position.",
   "As you breathe out, bring the bar down until it touches your upper chest by drawing the shoulders and the upper arms down and back. Tip: Concentrate on squeezing the back muscles once you reach the full contracted position. The upper torso should remain stationary and only the arms should move. The forearms should do no other work except for holding the bar; therefore do not try to pull down the bar using the forearms.",
   "After a second at the contracted position squeezing your shoulder blades together, slowly raise the bar back to the starting position when your arms are fully extended and the lats are fully stretched. Inhale during this portion of the movement.",
   "Repeat this motion for the prescribed amount of repetitions."
  ],
  "secondary": [
   "biceps",
   "upper_back",
   "rear_delts"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Wide grip lat pulldown": {
  "steps": [
   "Sit down on a pull-down machine with a wide bar attached to the top pulley. Make sure that you adjust the knee pad of the machine to fit your height. These pads will prevent your body from being raised by the resistance attached to the bar.",
   "Grab the bar with the palms facing forward using the prescribed grip. Note on grips: For a wide grip, your hands need to be spaced out at a distance wider than shoulder width. For a medium grip, your hands need to be spaced out at a distance equal to your shoulder width and for a close grip at a distance smaller than your shoulder width.",
   "As you have both arms extended in front of you holding the bar at the chosen grip width, bring your torso back around 30 degrees or so while creating a curvature on your lower back and sticking your chest out. This is your starting position.",
   "As you breathe out, bring the bar down until it touches your upper chest by drawing the shoulders and the upper arms down and back. Tip: Concentrate on squeezing the back muscles once you reach the full contracted position. The upper torso should remain stationary and only the arms should move. The forearms should do no other work except for holding the bar; therefore do not try to pull down the bar using the forearms.",
   "After a second at the contracted position squeezing your shoulder blades together, slowly raise the bar back to the starting position when your arms are fully extended and the lats are fully stretched. Inhale during this portion of the movement.",
   "Repeat this motion for the prescribed amount of repetitions."
  ],
  "secondary": [
   "biceps",
   "upper_back",
   "rear_delts"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Pull-up": {
  "steps": [
   "Grab the pull-up bar with the palms facing forward using the prescribed grip. Note on grips: For a wide grip, your hands need to be spaced out at a distance wider than your shoulder width. For a medium grip, your hands need to be spaced out at a distance equal to your shoulder width and for a close grip at a distance smaller than your shoulder width.",
   "As you have both arms extended in front of you holding the bar at the chosen grip width, bring your torso back around 30 degrees or so while creating a curvature on your lower back and sticking your chest out. This is your starting position.",
   "Pull your torso up until the bar touches your upper chest by drawing the shoulders and the upper arms down and back. Exhale as you perform this portion of the movement. Tip: Concentrate on squeezing the back muscles once you reach the full contracted position. The upper torso should remain stationary as it moves through space and only the arms should move. The forearms should do no other work other than hold the bar.",
   "After a second on the contracted position, start to inhale and slowly lower your torso back to the starting position when your arms are fully extended and the lats are fully stretched.",
   "Repeat this motion for the prescribed amount of repetitions."
  ],
  "secondary": [
   "biceps",
   "upper_back"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Straight arm pulldown": {
  "steps": [
   "You will start by grabbing the wide bar from the top pulley of a pulldown machine and using a wider than shoulder-width pronated (palms down) grip. Step backwards two feet or so.",
   "Bend your torso forward at the waist by around 30-degrees with your arms fully extended in front of you and a slight bend at the elbows. If your arms are not fully extended then you need to step a bit more backwards until they are. Once your arms are fully extended and your torso is slightly bent at the waist, tighten the lats and then you are ready to begin.",
   "While keeping the arms straight, pull the bar down by contracting the lats until your hands are next to the side of the thighs. Breathe out as you perform this step.",
   "While keeping the arms straight, go back to the starting position while breathing in.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Seated row": {
  "steps": [
   "For this exercise you will need access to a low pulley row machine with a V-bar. Note: The V-bar will enable you to have a neutral grip where the palms of your hands face each other. To get into the starting position, first sit down on the machine and place your feet on the front platform or crossbar provided making sure that your knees are slightly bent and not locked.",
   "Lean over as you keep the natural alignment of your back and grab the V-bar handles.",
   "With your arms extended pull back until your torso is at a 90-degree angle from your legs. Your back should be slightly arched and your chest should be sticking out. You should be feeling a nice stretch on your lats as you hold the bar in front of you. This is the starting position of the exercise.",
   "Keeping the torso stationary, pull the handles back towards your torso while keeping the arms close to it until you touch the abdominals. Breathe out as you perform that movement. At that point you should be squeezing your back muscles hard. Hold that contraction for a second and slowly go back to the original position while breathing in.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [
   "biceps",
   "lats",
   "rear_delts"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Wide grip seated row": {
  "steps": [
   "For this exercise you will need access to a low pulley row machine with a V-bar. Note: The V-bar will enable you to have a neutral grip where the palms of your hands face each other. To get into the starting position, first sit down on the machine and place your feet on the front platform or crossbar provided making sure that your knees are slightly bent and not locked.",
   "Lean over as you keep the natural alignment of your back and grab the V-bar handles.",
   "With your arms extended pull back until your torso is at a 90-degree angle from your legs. Your back should be slightly arched and your chest should be sticking out. You should be feeling a nice stretch on your lats as you hold the bar in front of you. This is the starting position of the exercise.",
   "Keeping the torso stationary, pull the handles back towards your torso while keeping the arms close to it until you touch the abdominals. Breathe out as you perform that movement. At that point you should be squeezing your back muscles hard. Hold that contraction for a second and slowly go back to the original position while breathing in.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [
   "biceps",
   "lats",
   "rear_delts"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Bent over barbell row": {
  "steps": [
   "Holding a barbell with a pronated grip (palms facing down), bend your knees slightly and bring your torso forward, by bending at the waist, while keeping the back straight until it is almost parallel to the floor. Tip: Make sure that you keep the head up. The barbell should hang directly in front of you as your arms hang perpendicular to the floor and your torso. This is your starting position.",
   "Now, while keeping the torso stationary, breathe out and lift the barbell to you. Keep the elbows close to the body and only use the forearms to hold the weight. At the top contracted position, squeeze the back muscles and hold for a brief pause.",
   "Then inhale and slowly lower the barbell back to the starting position.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [
   "biceps",
   "lats",
   "rear_delts"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Dumbbell row": {
  "steps": [
   "Choose a flat bench and place a dumbbell on each side of it.",
   "Place the right leg on top of the end of the bench, bend your torso forward from the waist until your upper body is parallel to the floor, and place your right hand on the other end of the bench for support.",
   "Use the left hand to pick up the dumbbell on the floor and hold the weight while keeping your lower back straight. The palm of the hand should be facing your torso. This will be your starting position.",
   "Pull the resistance straight up to the side of your chest, keeping your upper arm close to your side and keeping the torso stationary. Breathe out as you perform this step. Tip: Concentrate on squeezing the back muscles once you reach the full contracted position. Also, make sure that the force is performed with the back muscles and not the arms. Finally, the upper torso should remain stationary and only the arms should move. The forearms should do no other work except for holding the dumbbell; therefore do not try to pull the dumbbell up using the forearms.",
   "Lower the resistance straight down to the starting position. Breathe in as you perform this step.",
   "Repeat the movement for the specified amount of repetitions.",
   "Switch sides and repeat again with the other arm."
  ],
  "secondary": [
   "biceps",
   "lats",
   "rear_delts"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "T-bar row": {
  "steps": [
   "Position a bar into a landmine or in a corner to keep it from moving. Load an appropriate weight onto your end.",
   "Stand over the bar, and position a Double D row handle around the bar next to the collar. Using your hips and legs, rise to a standing position.",
   "Assume a wide stance with your hips back and your chest up. Your arms should be extended. This will be your starting position.",
   "Pull the weight to your upper abdomen by retracting the shoulder blades and flexing the elbows. Do not jerk the weight or cheat during the movement.",
   "After a brief pause, return to the starting position."
  ],
  "secondary": [
   "biceps",
   "lats"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Machine row": {
  "steps": [
   "Load an appropriate weight onto the pins and adjust the seat height so that the handles are at chest level. Grasp the handles with either a neutral or pronated grip. This will be your starting position.",
   "Pull the handles towards your torso, retracting your shoulder blades as you flex the elbow.",
   "Pause at the bottom of the motion, and then slowly return the handles to the starting position. For multiple repetitions, avoid completely returning the weight to the stops to keep tension on the muscles being worked."
  ],
  "secondary": [
   "lats",
   "biceps"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Iso lateral low row": {
  "steps": [
   "Load an appropriate weight onto the pins and adjust the seat height so that the handles are at chest level. Grasp the handles with either a neutral or pronated grip. This will be your starting position.",
   "Pull the handles towards your torso, retracting your shoulder blades as you flex the elbow.",
   "Pause at the bottom of the motion, and then slowly return the handles to the starting position. For multiple repetitions, avoid completely returning the weight to the stops to keep tension on the muscles being worked."
  ],
  "secondary": [
   "lats",
   "biceps"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Chest supported row": {
  "steps": [
   "Load up the T-bar Row Machine with the desired weight and adjust the leg height so that your upper chest is at the top of the pad. Tip: In some machines all you can do is stand on the appropriate step that allows you to be at a height that has the upper chest at the top of the pad.",
   "Lay face down on the pad and grab the handles. You can either use a palms down, palms up, or palms in position depending on what part of your back you want to emphasize.",
   "Lift the bar off the rack and extend your arms in front of you. This will be your starting position.",
   "As you exhale slowly pull the weight up and squeeze your back at the top of the movement. Tip: Keep the upper arms as close to the torso as possible throughout the movement in order to better engage the back muscles. Also, do not lift your body off of the pad at any time and refrain from using the biceps to lift the weight.",
   "After a second contraction at the top of the movement, as you inhale, slowly go back down to the starting position.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [
   "biceps",
   "lats"
  ],
  "level": "intermediate",
  "mechanic": "compound"
 },
 "Lower back extension": {
  "steps": [
   "Lie face down on a hyperextension bench, tucking your ankles securely under the footpads.",
   "Adjust the upper pad if possible so your upper thighs lie flat across the wide pad, leaving enough room for you to bend at the waist without any restriction.",
   "With your body straight, cross your arms in front of you (my preference) or behind your head. This will be your starting position. Tip: You can also hold a weight plate for extra resistance in front of you under your crossed arms.",
   "Start bending forward slowly at the waist as far as you can while keeping your back flat. Inhale as you perform this movement. Keep moving forward until you feel a nice stretch on the hamstrings and you can no longer keep going without a rounding of the back. Tip: Never round the back as you perform this exercise. Also, some people can go farther than others. The key thing is that you go as far as your body allows you to without rounding the back.",
   "Slowly raise your torso back to the initial position as you inhale. Tip: Avoid the temptation to arch your back past a straight line. Also, do not swing the torso at any time in order to protect the back from injury.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [
   "glutes",
   "hamstrings"
  ],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Deadlift": {
  "steps": [
   "Stand in front of a loaded barbell.",
   "While keeping the back as straight as possible, bend your knees, bend forward and grasp the bar using a medium (shoulder width) overhand grip. This will be the starting position of the exercise. Tip: If it is difficult to hold on to the bar with this grip, alternate your grip or use wrist straps.",
   "While holding the bar, start the lift by pushing with your legs while simultaneously getting your torso to the upright position as you breathe out. In the upright position, stick your chest out and contract the back by bringing the shoulder blades back. Think of how the soldiers in the military look when they are in standing in attention.",
   "Go back to the starting position by bending at the knees while simultaneously leaning the torso forward at the waist while keeping the back straight. When the weights on the bar touch the floor you are back at the starting position and ready to perform another repetition.",
   "Perform the amount of repetitions prescribed in the program."
  ],
  "secondary": [
   "glutes",
   "hamstrings",
   "quads",
   "calves",
   "forearms",
   "lats",
   "upper_back",
   "traps"
  ],
  "level": "intermediate",
  "mechanic": "compound"
 },
 "Dumbbell shoulder press": {
  "steps": [
   "Grab a couple of dumbbells and sit on a military press bench or a utility bench that has a back support on it as you place the dumbbells upright on top of your thighs.",
   "Clean the dumbbells up one at a time by using your thighs to bring the dumbbells up to shoulder height at each side.",
   "Rotate the wrists so that the palms of your hands are facing forward. This is your starting position.",
   "As you exhale, push the dumbbells up until they touch at the top.",
   "After a second pause, slowly come down back to the starting position as you inhale.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [
   "triceps"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Shoulder press machine": {
  "steps": [
   "Sit down on the Shoulder Press Machine and select the weight.",
   "Grab the handles to your sides as you keep the elbows bent and in line with your torso. This will be your starting position.",
   "Now lift the handles as you exhale and you extend the arms fully. At the top of the position make sure that you hold the contraction for a second.",
   "Lower the handles slowly back to the starting position as you inhale.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [
   "triceps"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Overhead press": {
  "steps": [
   "Sit on a bench with back support in a squat rack. Position a barbell at a height that is just above your head. Grab the barbell with a pronated grip (palms facing forward).",
   "Once you pick up the barbell with the correct grip width, lift the bar up over your head by locking your arms. Hold at about shoulder level and slightly in front of your head. This is your starting position.",
   "Lower the bar down to the shoulders slowly as you inhale.",
   "Lift the bar back up to the starting position as you exhale.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [
   "chest",
   "triceps"
  ],
  "level": "intermediate",
  "mechanic": "compound"
 },
 "Arnold press": {
  "steps": [
   "Sit on an exercise bench with back support and hold two dumbbells in front of you at about upper chest level with your palms facing your body and your elbows bent. Tip: Your arms should be next to your torso. The starting position should look like the contracted portion of a dumbbell curl.",
   "Now to perform the movement, raise the dumbbells as you rotate the palms of your hands until they are facing forward.",
   "Continue lifting the dumbbells until your arms are extended above you in straight arm position. Breathe out as you perform this portion of the movement.",
   "After a second pause at the top, begin to lower the dumbbells to the original position by rotating the palms of your hands towards you. Tip: The left arm will be rotated in a counter clockwise manner while the right one will be rotated clockwise. Breathe in as you perform this portion of the movement.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [
   "triceps"
  ],
  "level": "intermediate",
  "mechanic": "compound"
 },
 "Front raise": {
  "steps": [
   "Pick a couple of dumbbells and stand with a straight torso and the dumbbells on front of your thighs at arms length with the palms of the hand facing your thighs. This will be your starting position.",
   "While maintaining the torso stationary (no swinging), lift the left dumbbell to the front with a slight bend on the elbow and the palms of the hands always facing down. Continue to go up until you arm is slightly above parallel to the floor. Exhale as you execute this portion of the movement and pause for a second at the top. Inhale after the second pause.",
   "Now lower the dumbbell back down slowly to the starting position as you simultaneously lift the right dumbbell.",
   "Continue alternating in this fashion until all of the recommended amount of repetitions have been performed for each arm."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Lateral raise": {
  "steps": [
   "Pick a couple of dumbbells and stand with a straight torso and the dumbbells by your side at arms length with the palms of the hand facing you. This will be your starting position.",
   "While maintaining the torso in a stationary position (no swinging), lift the dumbbells to your side with a slight bend on the elbow and the hands slightly tilted forward as if pouring water in a glass. Continue to go up until you arms are parallel to the floor. Exhale as you execute this movement and pause for a second at the top.",
   "Lower the dumbbells back down slowly to the starting position as you inhale.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Lateral raise machine": {
  "steps": [
   "Pick a couple of dumbbells and stand with a straight torso and the dumbbells by your side at arms length with the palms of the hand facing you. This will be your starting position.",
   "While maintaining the torso in a stationary position (no swinging), lift the dumbbells to your side with a slight bend on the elbow and the hands slightly tilted forward as if pouring water in a glass. Continue to go up until you arms are parallel to the floor. Exhale as you execute this movement and pause for a second at the top.",
   "Lower the dumbbells back down slowly to the starting position as you inhale.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Cable lateral raise": {
  "steps": [
   "Stand in the middle of two low pulleys that are opposite to each other and place a flat bench right behind you (in perpendicular fashion to you; the narrow edge of the bench should be the one behind you). Select the weight to be used on each pulley.",
   "Now sit at the edge of the flat bench behind you with your feet placed in front of your knees.",
   "Bend forward while keeping your back flat and rest your torso on the thighs.",
   "Have someone give you the single handles attached to the pulleys. Grasp the left pulley with the right hand and the right pulley with the left after you select your weight. The pulleys should run under your knees and your arms will be extended with palms facing each other and a slight bend at the elbows. This will be the starting position.",
   "While keeping the arms stationary, raise the upper arms to the sides until they are parallel to the floor and at shoulder height. Exhale during the execution of this movement and hold the contraction for a second.",
   "Slowly lower your arms to the starting position as you inhale.",
   "Repeat for the recommended amount of repetitions. Tip: Maintain upper arms perpendicular to torso and a fixed elbow position (10 degree to 30 degree angle) throughout exercise."
  ],
  "secondary": [
   "upper_back",
   "traps"
  ],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Seated lateral raise": {
  "steps": [
   "Pick a couple of dumbbells and sit at the end of a flat bench with your feet firmly on the floor. Hold the dumbbells with your palms facing in and your arms straight down at your sides at arms' length. This will be your starting position.",
   "While maintaining the torso stationary (no swinging), lift the dumbbells to your side with a slight bend on the elbow and the hands slightly tilted forward as if pouring water in a glass. Continue to go up until you arms are parallel to the floor. Exhale as you execute this movement and pause for a second at the top.",
   "Lower the dumbbells back down slowly to the starting position as you inhale.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Rear delt machine": {
  "steps": [
   "Adjust the handles so that they are fully to the rear. Make an appropriate weight selection and adjust the seat height so the handles are at shoulder level. Grasp the handles with your hands facing inwards. This will be your starting position.",
   "In a semicircular motion, pull your hands out to your side and back, contracting your rear delts.",
   "Keep your arms slightly bent throughout the movement, with all of the motion occurring at the shoulder joint.",
   "Pause at the rear of the movement, and slowly return the weight to the starting position."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Cable rear delt fly": {
  "steps": [
   "Adjust the pulleys to the appropriate height and adjust the weight. The pulleys should be above your head.",
   "Grab the left pulley with your right hand and the right pulley with your left hand, crossing them in front of you. This will be your starting position.",
   "Initiate the movement by moving your arms back and outward, keeping your arms straight as you execute the movement.",
   "Pause at the end of the motion before returning the handles to the start position."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Face pull": {
  "steps": [
   "Facing a high pulley with a rope or dual handles attached, pull the weight directly towards your face, separating your hands as you do so. Keep your upper arms parallel to the ground."
  ],
  "secondary": [
   "upper_back"
  ],
  "level": "intermediate",
  "mechanic": "compound"
 },
 "Bent-over reverse fly": {
  "steps": [
   "To begin, lie down on an incline bench with the chest and stomach pressing against the incline. Have the dumbbells in each hand with the palms facing each other (neutral grip).",
   "Extend the arms in front of you so that they are perpendicular to the angle of the bench. The legs should be stationary while applying pressure with the ball of your toes. This is the starting position.",
   "Maintaining the slight bend of the elbows, move the weights out and away from each other (to the side) in an arc motion while exhaling. Tip: Try to squeeze your shoulder blades together to get the best results from this exercise.",
   "The arms should be elevated until they are parallel to the floor.",
   "Feel the contraction and slowly lower the weights back down to the starting position while inhaling.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Barbell shrug": {
  "steps": [
   "Stand up straight with your feet at shoulder width as you hold a barbell with both hands in front of you using a pronated grip (palms facing the thighs). Tip: Your hands should be a little wider than shoulder width apart. You can use wrist wraps for this exercise for a better grip. This will be your starting position.",
   "Raise your shoulders up as far as you can go as you breathe out and hold the contraction for a second. Tip: Refrain from trying to lift the barbell by using your biceps.",
   "Slowly return to the starting position as you breathe in.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Dumbbell shrug": {
  "steps": [
   "Stand erect with a dumbbell on each hand (palms facing your torso), arms extended on the sides.",
   "Lift the dumbbells by elevating the shoulders as high as possible while you exhale. Hold the contraction at the top for a second. Tip: The arms should remain extended at all times. Refrain from using the biceps to help lift the dumbbells. Only the shoulders should be moving up and down.",
   "Lower the dumbbells back to the original position.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Incline dumbbell shrug": {
  "steps": [
   "Stand erect with a dumbbell on each hand (palms facing your torso), arms extended on the sides.",
   "Lift the dumbbells by elevating the shoulders as high as possible while you exhale. Hold the contraction at the top for a second. Tip: The arms should remain extended at all times. Refrain from using the biceps to help lift the dumbbells. Only the shoulders should be moving up and down.",
   "Lower the dumbbells back to the original position.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Cable shrug": {
  "steps": [
   "Grasp a cable bar attachment that is attached to a low pulley with a shoulder width or slightly wider overhand (palms facing down) grip.",
   "Stand erect close to the pulley with your arms extended in front of you holding the bar. This will be your starting position.",
   "Lift the bar by elevating the shoulders as high as possible as you exhale. Hold the contraction at the top for a second. Tip: The arms should remain extended at all times. Refrain from using the biceps to help lift the bar. Only the shoulders should be moving up and down.",
   "Lower the bar back to the original position.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Barbell curl": {
  "steps": [
   "Stand up with your torso upright while holding a barbell at a shoulder-width grip. The palm of your hands should be facing forward and the elbows should be close to the torso. This will be your starting position.",
   "While holding the upper arms stationary, curl the weights forward while contracting the biceps as you breathe out. Tip: Only the forearms should move.",
   "Continue the movement until your biceps are fully contracted and the bar is at shoulder level. Hold the contracted position for a second and squeeze the biceps hard.",
   "Slowly begin to bring the bar back to starting position as your breathe in.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [
   "forearms"
  ],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "EZ bar curl": {
  "steps": [
   "Stand up straight while holding an EZ curl bar at the wide outer handle. The palms of your hands should be facing forward and slightly tilted inward due to the shape of the bar. Keep your elbows close to your torso. This will be your starting position.",
   "Now, while keeping your upper arms stationary, exhale and curl the weights forward while contracting the biceps. Focus on only moving your forearms.",
   "Continue to raise the weight until your biceps are fully contracted and the bar is at shoulder level. Hold the top contracted position for a moment and squeeze the biceps.",
   "Then inhale and slowly lower the bar back to the starting position.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Dumbbell curl": {
  "steps": [
   "Stand up straight with a dumbbell in each hand at arm's length. Keep your elbows close to your torso and rotate the palms of your hands until they are facing forward. This will be your starting position.",
   "Now, keeping the upper arms stationary, exhale and curl the weights while contracting your biceps. Continue to raise the weights until your biceps are fully contracted and the dumbbells are at shoulder level. Hold the contracted position for a brief pause as you squeeze your biceps.",
   "Then, inhale and slowly begin to lower the dumbbells back to the starting position.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [
   "forearms"
  ],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Incline dumbbell curl": {
  "steps": [
   "Sit back on an incline bench with a dumbbell in each hand held at arms length. Keep your elbows close to your torso and rotate the palms of your hands until they are facing forward. This will be your starting position.",
   "While holding the upper arm stationary, curl the weights forward while contracting the biceps as you breathe out. Only the forearms should move. Continue the movement until your biceps are fully contracted and the dumbbells are at shoulder level. Hold the contracted position for a second.",
   "Slowly begin to bring the dumbbells back to starting position as your breathe in.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Hammer curl": {
  "steps": [
   "Stand up with your torso upright and a dumbbell on each hand being held at arms length. The elbows should be close to the torso.",
   "The palms of the hands should be facing your torso. This will be your starting position.",
   "Now, while holding your upper arm stationary, exhale and curl the weight forward while contracting the biceps. Continue to raise the weight until the biceps are fully contracted and the dumbbell is at shoulder level. Hold the contracted position for a brief moment as you squeeze the biceps. Tip: Focus on keeping the elbow stationary and only moving your forearm.",
   "After the brief pause, inhale and slowly begin the lower the dumbbells back down to the starting position.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Spider curl": {
  "steps": [
   "Start out by setting the bar on the part of the preacher bench that you would normally sit on. Make sure to align the barbell properly so that it is balanced and will not fall off.",
   "Move to the front side of the preacher bench (the part where the arms usually lay) and position yourself to lay at a 45 degree slant with your torso and stomach pressed against the front side of the preacher bench.",
   "Make sure that your feet (especially the toes) are well positioned on the floor and place your upper arms on top of the pad located on the inside part of the preacher bench.",
   "Use your arms to grab the barbell with a supinated grip (palms facing up) at about shoulder width apart or slightly closer from each other.",
   "Slowly begin to lift the barbell upwards and exhale. Hold the contracted position for a second as you squeeze the biceps.",
   "Slowly begin to bring the barbell back to the starting position as your breathe in. .",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Preacher curl": {
  "steps": [
   "To perform this movement you will need a preacher bench and an E-Z bar. Grab the E-Z curl bar at the close inner handle (either have someone hand you the bar which is preferable or grab the bar from the front bar rest provided by most preacher benches). The palm of your hands should be facing forward and they should be slightly tilted inwards due to the shape of the bar.",
   "With the upper arms positioned against the preacher bench pad and the chest against it, hold the E-Z Curl Bar at shoulder length. This will be your starting position.",
   "As you breathe in, slowly lower the bar until your upper arm is extended and the biceps is fully stretched.",
   "As you exhale, use the biceps to curl the weight up until your biceps is fully contracted and the bar is at shoulder height. Squeeze the biceps hard and hold this position for a second.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Cable curl": {
  "steps": [
   "Stand up with your torso upright while holding a cable curl bar that is attached to a low pulley. Grab the cable bar at shoulder width and keep the elbows close to the torso. The palm of your hands should be facing up (supinated grip). This will be your starting position.",
   "While holding the upper arms stationary, curl the weights while contracting the biceps as you breathe out. Only the forearms should move. Continue the movement until your biceps are fully contracted and the bar is at shoulder level. Hold the contracted position for a second as you squeeze the muscle.",
   "Slowly begin to bring the curl bar back to starting position as your breathe in.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Close grip cable curl": {
  "steps": [
   "Stand up with your torso upright while holding a cable curl bar that is attached to a low pulley. Grab the cable bar at shoulder width and keep the elbows close to the torso. The palm of your hands should be facing up (supinated grip). This will be your starting position.",
   "While holding the upper arms stationary, curl the weights while contracting the biceps as you breathe out. Only the forearms should move. Continue the movement until your biceps are fully contracted and the bar is at shoulder level. Hold the contracted position for a second as you squeeze the muscle.",
   "Slowly begin to bring the curl bar back to starting position as your breathe in.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Concentration curl": {
  "steps": [
   "Sit down on a flat bench with one dumbbell in front of you between your legs. Your legs should be spread with your knees bent and feet on the floor.",
   "Use your right arm to pick the dumbbell up. Place the back of your right upper arm on the top of your inner right thigh. Rotate the palm of your hand until it is facing forward away from your thigh. Tip: Your arm should be extended and the dumbbell should be above the floor. This will be your starting position.",
   "Keep your upper arm against your inner thigh and curl the dumbbell toward your shoulder without swinging your torso. Pause briefly at the top.",
   "Lower the dumbbell with control to the starting position.",
   "Repeat for the recommended amount of repetitions. Then repeat the movement with the left arm."
  ],
  "secondary": [
   "forearms"
  ],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Zottman curl": {
  "steps": [
   "Stand up with your torso upright and a dumbbell in each hand being held at arms length. The elbows should be close to the torso.",
   "Make sure the palms of the hands are facing each other. This will be your starting position.",
   "While holding the upper arm stationary, curl the weights while contracting the biceps as you breathe out. Only the forearms should move. Your wrist should rotate so that you have a supinated (palms up) grip. Continue the movement until your biceps are fully contracted and the dumbbells are at shoulder level.",
   "Hold the contracted position for a second as you squeeze the biceps.",
   "Now during the contracted position, rotate your wrist until you now have a pronated (palms facing down) grip with the thumb at a higher position than the pinky.",
   "Slowly begin to bring the dumbbells back down using the pronated grip.",
   "As the dumbbells close your thighs, start rotating the wrist so that you go back to a neutral (palms facing your body) grip.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [
   "forearms"
  ],
  "level": "intermediate",
  "mechanic": "isolation"
 },
 "Rope pushdown": {
  "steps": [
   "Attach a rope attachment to a high pulley and grab with a neutral grip (palms facing each other).",
   "Standing upright with the torso straight and a very small inclination forward, bring the upper arms close to your body and perpendicular to the floor. The forearms should be pointing up towards the pulley as they hold the rope with the palms facing each other. This is your starting position.",
   "Using the triceps, bring the rope down as you bring each side of the rope to the side of your thighs. At the end of the movement the arms are fully extended and perpendicular to the floor. The upper arms should always remain stationary next to your torso and only the forearms should move. Exhale as you perform this movement.",
   "After holding for a second, at the contracted position, bring the rope slowly up to the starting point. Breathe in as you perform this step.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "V-bar pushdown": {
  "steps": [
   "Attach a V-Bar to a high pulley and grab with an overhand grip (palms facing down) at shoulder width.",
   "Standing upright with the torso straight and a very small inclination forward, bring the upper arms close to your body and perpendicular to the floor. The forearms should be pointing up towards the pulley as they hold the bar. The thumbs should be higher than the small finger. This is your starting position.",
   "Using the triceps, bring the bar down until it touches the front of your thighs and the arms are fully extended perpendicular to the floor. The upper arms should always remain stationary next to your torso and only the forearms should move. Exhale as you perform this movement.",
   "After a second hold at the contracted position, bring the V-Bar slowly up to the starting point. Breathe in as you perform this step.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Straight bar pushdown": {
  "steps": [
   "Attach a straight or angled bar to a high pulley and grab with an overhand grip (palms facing down) at shoulder width.",
   "Standing upright with the torso straight and a very small inclination forward, bring the upper arms close to your body and perpendicular to the floor. The forearms should be pointing up towards the pulley as they hold the bar. This is your starting position.",
   "Using the triceps, bring the bar down until it touches the front of your thighs and the arms are fully extended perpendicular to the floor. The upper arms should always remain stationary next to your torso and only the forearms should move. Exhale as you perform this movement.",
   "After a second hold at the contracted position, bring the bar slowly up to the starting point. Breathe in as you perform this step.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Cable overhead triceps extension": {
  "steps": [
   "Attach a rope to the bottom pulley of the pulley machine.",
   "Grasping the rope with both hands, extend your arms with your hands directly above your head using a neutral grip (palms facing each other). Your elbows should be in close to your head and the arms should be perpendicular to the floor with the knuckles aimed at the ceiling. This will be your starting position.",
   "Slowly lower the rope behind your head as you hold the upper arms stationary. Inhale as you perform this movement and pause when your triceps are fully stretched.",
   "Return to the starting position by flexing your triceps as you breathe out.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Single arm cable pushdown": {
  "steps": [
   "With your right hand, grasp a single handle attached to the high-cable pulley using a supinated (underhand; palms facing up) grip. You should be standing directly in front of the weight stack.",
   "Now pull the handle down so that your upper arm and elbow are locked in to the side of your body. Your upper arm and forearm should form an acute angle (less than 90-degrees). You can keep the other arm by the waist and you can have one leg in front of you and the other one back for better balance. This will be your starting position.",
   "As you contract the triceps, move the single handle attachment down to your side until your arm is straight. Breathe out as you perform this movement. Tip: Only the forearms should move. Your upper arms should remain stationary at all times.",
   "Squeeze the triceps and hold for a second in this contracted position.",
   "Slowly return the handle to the starting position.",
   "Repeat for the recommended amount of repetitions and then perform the same movement with the other arm."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Skull crusher": {
  "steps": [
   "Using a close grip, lift the EZ bar and hold it with your elbows in as you lie on the bench. Your arms should be perpendicular to the floor. This will be your starting position.",
   "Keeping the upper arms stationary, lower the bar by allowing the elbows to flex. Inhale as you perform this portion of the movement. Pause once the bar is directly above the forehead.",
   "Lift the bar back to the starting position by extending the elbow and exhaling.",
   "Repeat."
  ],
  "secondary": [
   "forearms"
  ],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Close grip bench press": {
  "steps": [
   "Lie back on a flat bench. Using a close grip (around shoulder width), lift the bar from the rack and hold it straight over you with your arms locked. This will be your starting position.",
   "As you breathe in, come down slowly until you feel the bar on your middle chest. Tip: Make sure that - as opposed to a regular bench press - you keep the elbows close to the torso at all times in order to maximize triceps involvement.",
   "After a second pause, bring the bar back to the starting position as you breathe out and push the bar using your triceps muscles. Lock your arms in the contracted position, hold for a second and then start coming down slowly again. Tip: It should take at least twice as long to go down than to come up.",
   "Repeat the movement for the prescribed amount of repetitions.",
   "When you are done, place the bar back in the rack."
  ],
  "secondary": [
   "chest",
   "front_delts"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Triceps kickback": {
  "steps": [
   "Start with a dumbbell in each hand and your palms facing your torso. Keep your back straight with a slight bend in the knees and bend forward at the waist. Your torso should be almost parallel to the floor. Make sure to keep your head up. Your upper arms should be close to your torso and parallel to the floor. Your forearms should be pointed towards the floor as you hold the weights. There should be a 90-degree angle formed between your forearm and upper arm. This is your starting position.",
   "Now, while keeping your upper arms stationary, exhale and use your triceps to lift the weights until the arm is fully extended. Focus on moving the forearm.",
   "After a brief pause at the top contraction, inhale and slowly lower the dumbbells back down to the starting position.",
   "Repeat the movement for the prescribed amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Reverse curl": {
  "steps": [
   "Stand up with your torso upright while holding a barbell at shoulder width with the elbows close to the torso. The palm of your hands should be facing down (pronated grip). This will be your starting position.",
   "While holding the upper arms stationary, curl the weights while contracting the biceps as you breathe out. Only the forearms should move. Continue the movement until your biceps are fully contracted and the bar is at shoulder level. Hold the contracted position for a second as you squeeze the muscle.",
   "Slowly begin to bring the bar back to starting position as your breathe in.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [
   "biceps"
  ],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Reverse cable curl": {
  "steps": [
   "Stand up with your torso upright while holding a bar attachment that is attached to a low pulley using a pronated (palms down) and shoulder width grip. Make sure also that you keep the elbows close to the torso. This will be your starting position.",
   "While holding the upper arms stationary, curl the weights while contracting the biceps as you breathe out. Only the forearms should move. Continue the movement until your biceps are fully contracted and the bar is at shoulder level. Hold the contracted position for a second as you squeeze the muscle.",
   "Slowly begin to bring the bar back to starting position as your breathe in.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [
   "biceps"
  ],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Wrist curl": {
  "steps": [
   "Start out by placing a barbell on one side of a flat bench.",
   "Kneel down on both of your knees so that your body is facing the flat bench.",
   "Use your arms to grab the barbell with a supinated grip (palms up) and bring them up so that your forearms are resting against the flat bench. Your wrists should be hanging over the edge.",
   "Start out by curling your wrist upwards and exhaling.",
   "Slowly lower your wrists back down to the starting position while inhaling.",
   "Your forearms should be stationary as your wrist is the only movement needed to perform this exercise.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Squat": {
  "steps": [
   "This exercise is best performed inside a squat rack for safety purposes. To begin, first set the bar on a rack to just below shoulder level. Once the correct height is chosen and the bar is loaded, step under the bar and place the back of your shoulders (slightly below the neck) across it.",
   "Hold on to the bar using both arms at each side and lift it off the rack by first pushing with your legs and at the same time straightening your torso.",
   "Step away from the rack and position your legs using a shoulder width medium stance with the toes slightly pointed out. Keep your head up at all times and also maintain a straight back. This will be your starting position. (Note: For the purposes of this discussion we will use the medium stance described above which targets overall development; however you can choose any of the three stances discussed in the foot stances section).",
   "Begin to slowly lower the bar by bending the knees and hips as you maintain a straight posture with the head up. Continue down until the angle between the upper leg and the calves becomes slightly less than 90-degrees. Inhale as you perform this portion of the movement. Tip: If you performed the exercise correctly, the front of the knees should make an imaginary straight line with the toes that is perpendicular to the front. If your knees are past that imaginary line (if they are past your toes) then you are placing undue stress on the knee and the exercise has been performed incorrectly.",
   "Begin to raise the bar as you exhale by pushing the floor with the heel of your foot as you straighten the legs again and go back to the starting position.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [
   "calves",
   "glutes",
   "hamstrings",
   "lower_back"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Smith machine squat": {
  "steps": [
   "To begin, first set the bar on the height that best matches your height. Once the correct height is chosen and the bar is loaded, step under the bar and place the back of your shoulders (slightly below the neck) across it.",
   "Hold on to the bar using both arms at each side (palms facing forward), unlock it and lift it off the rack by first pushing with your legs and at the same time straightening your torso.",
   "Position your legs using a shoulder width medium stance with the toes slightly pointed out. Keep your head up at all times and also maintain a straight back. This will be your starting position. (Note: For the purposes of this discussion we will use the medium stance which targets overall development; however you can choose any of the three stances discussed in the foot stances section).",
   "Begin to slowly lower the bar by bending the knees as you maintain a straight posture with the head up. Continue down until the angle between the upper leg and the calves becomes slightly less than 90-degrees (which is the point in which the upper legs are below parallel to the floor). Inhale as you perform this portion of the movement. Tip: If you performed the exercise correctly, the front of the knees should make an imaginary straight line with the toes that is perpendicular to the front. If your knees are past that imaginary line (if they are past your toes) then you are placing undue stress on the knee and the exercise has been performed incorrectly.",
   "Begin to raise the bar as you exhale by pushing the floor with the heel of your foot as you straighten the legs again and go back to the starting position.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [
   "calves",
   "glutes",
   "hamstrings",
   "lower_back"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Leg press": {
  "steps": [
   "Using a leg press machine, sit down on the machine and place your legs on the platform directly in front of you at a medium (shoulder width) foot stance. (Note: For the purposes of this discussion we will use the medium stance described above which targets overall development; however you can choose any of the three stances described in the foot positioning section).",
   "Lower the safety bars holding the weighted platform in place and press the platform all the way up until your legs are fully extended in front of you. Tip: Make sure that you do not lock your knees. Your torso and the legs should make a perfect 90-degree angle. This will be your starting position.",
   "As you inhale, slowly lower the platform until your upper and lower legs make a 90-degree angle.",
   "Pushing mainly with the heels of your feet and using the quadriceps go back to the starting position as you exhale.",
   "Repeat for the recommended amount of repetitions and ensure to lock the safety pins properly once you are done. You do not want that platform falling on you fully loaded."
  ],
  "secondary": [
   "calves",
   "glutes",
   "hamstrings"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Hack squat": {
  "steps": [
   "Place the back of your torso against the back pad of the machine and hook your shoulders under the shoulder pads provided.",
   "Position your legs in the platform using a shoulder width medium stance with the toes slightly pointed out. Tip: Keep your head up at all times and also maintain the back on the pad at all times.",
   "Place your arms on the side handles of the machine and disengage the safety bars (which on most designs is done by moving the side handles from a facing front position to a diagonal position).",
   "Now straighten your legs without locking the knees. This will be your starting position. (Note: For the purposes of this discussion we will use the medium stance described above which targets overall development; however you can choose any of the three stances described in the foot positioning section).",
   "Begin to slowly lower the unit by bending the knees as you maintain a straight posture with the head up (back on the pad at all times). Continue down until the angle between the upper leg and the calves becomes slightly less than 90-degrees (which is the point in which the upper legs are below parallel to the floor). Inhale as you perform this portion of the movement. Tip: If you performed the exercise correctly, the front of the knees should make an imaginary straight line with the toes that is perpendicular to the front. If your knees are past that imaginary line (if they are past your toes) then you are placing undue stress on the knee and the exercise has been performed incorrectly.",
   "Begin to raise the unit as you exhale by pushing the floor with mainly with the heel of your foot as you straighten the legs again and go back to the starting position.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [
   "calves",
   "glutes",
   "hamstrings"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Sissy squat": {
  "steps": [
   "Standing upright, with feet at shoulder width and toes raised, use one hand to hold onto the beams of a squat rack and the opposite arm to hold a plate on top of your chest. This is your starting position.",
   "As you use one arm to hold yourself, bend at the knees and slowly lower your torso toward the ground by bringing your pelvis and knees forward. Inhale as you go down and stop when your upper and lower legs almost create a 90-degree angle. Hold the stretch position for a second.",
   "After your one second hold, use your thigh muscles to bring your torso back up to the starting position. Exhale as you move up.",
   "Repeat for the recommended amount of times."
  ],
  "secondary": [
   "calves",
   "glutes",
   "hamstrings"
  ],
  "level": "expert",
  "mechanic": "compound"
 },
 "Leg extension": {
  "steps": [
   "For this exercise you will need to use a leg extension machine. First choose your weight and sit on the machine with your legs under the pad (feet pointed forward) and the hands holding the side bars. This will be your starting position. Tip: You will need to adjust the pad so that it falls on top of your lower leg (just above your feet). Also, make sure that your legs form a 90-degree angle between the lower and upper leg. If the angle is less than 90-degrees then that means the knee is over the toes which in turn creates undue stress at the knee joint. If the machine is designed that way, either look for another machine or just make sure that when you start executing the exercise you stop going down once you hit the 90-degree angle.",
   "Using your quadriceps, extend your legs to the maximum as you exhale. Ensure that the rest of the body remains stationary on the seat. Pause a second on the contracted position.",
   "Slowly lower the weight back to the original position as you inhale, ensuring that you do not go past the 90-degree angle limit.",
   "Repeat for the recommended amount of times."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Bulgarian split squat": {
  "steps": [
   "Position yourself into a staggered stance with the rear foot elevated and front foot forward.",
   "Hold a dumbbell in each hand, letting them hang at the sides. This will be your starting position.",
   "Begin by descending, flexing your knee and hip to lower your body down. Maintain good posture throughout the movement. Keep the front knee in line with the foot as you perform the exercise.",
   "At the bottom of the movement, drive through the heel to extend the knee and hip to return to the starting position."
  ],
  "secondary": [
   "glutes",
   "hamstrings"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Smith machine Bulgarian split squat": {
  "steps": [
   "To begin, place a flat bench 2-3 feet behind the smith machine. Then, set the bar on the height that best matches your height. Once the correct height is chosen and the bar is loaded, step under the bar and place the back of your shoulders (slightly below the neck) across it.",
   "Hold on to the bar using both arms at each side (palms facing forward), unlock it and lift it off the rack by first pushing with your legs and at the same time straightening your torso.",
   "Position your legs by placing one foot slightly forward under the bar and extending your other leg back and place the top of your foot on the bench. This will be your starting position",
   "Begin to slowly lower the bar by bending the knee as you maintain a straight posture with the head up. Continue down until the angle between the upper leg and the calf becomes slightly less than 90-degrees (which is the point in which the upper legs are below parallel to the floor). Inhale as you perform this portion of the movement. Tip: If you performed the exercise correctly, the front of the knee should make an imaginary straight line with the toes that is perpendicular to the front. If your knee is past that imaginary line (if it is past your toes) then you are placing undue stress on the knee and the exercise has been performed incorrectly.",
   "Begin to raise the bar as you exhale by pushing the floor with the heel of your foot mainly as you straighten your leg again and go back to the starting position.",
   "Repeat for the recommended amount of repetitions.",
   "Switch legs and repeat the movement."
  ],
  "secondary": [
   "calves",
   "glutes",
   "hamstrings"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Walking lunge": {
  "steps": [
   "Begin standing with your feet shoulder width apart and a barbell across your upper back.",
   "Step forward with one leg, flexing the knees to drop your hips. Descend until your rear knee nearly touches the ground. Your posture should remain upright, and your front knee should stay above the front foot.",
   "Drive through the heel of your lead foot and extend both knees to raise yourself back up.",
   "Step forward with your rear foot, repeating the lunge on the opposite leg."
  ],
  "secondary": [
   "calves",
   "glutes",
   "hamstrings"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Step-up": {
  "steps": [
   "Stand up straight while holding a dumbbell on each hand (palms facing the side of your legs).",
   "Place the right foot on the elevated platform. Step on the platform by extending the hip and the knee of your right leg. Use the heel mainly to lift the rest of your body up and place the foot of the left leg on the platform as well. Breathe out as you execute the force required to come up.",
   "Step down with the left leg by flexing the hip and knee of the right leg as you inhale. Return to the original standing position by placing the right foot of to next to the left foot on the initial position.",
   "Repeat with the right leg for the recommended amount of repetitions and then perform with the left leg."
  ],
  "secondary": [
   "calves",
   "glutes",
   "hamstrings"
  ],
  "level": "intermediate",
  "mechanic": "compound"
 },
 "Seated leg curl": {
  "steps": [
   "Adjust the machine lever to fit your height and sit on the machine with your back against the back support pad.",
   "Place the back of lower leg on top of padded lever (just a few inches under the calves) and secure the lap pad against your thighs, just above the knees. Then grasp the side handles on the machine as you point your toes straight (or you can also use any of the other two stances) and ensure that the legs are fully straight right in front of you. This will be your starting position.",
   "As you exhale, pull the machine lever as far as possible to the back of your thighs by flexing at the knees. Keep your torso stationary at all times. Hold the contracted position for a second.",
   "Slowly return to the starting position as you breathe in.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Lying leg curl": {
  "steps": [
   "Adjust the machine lever to fit your height and lie face down on the leg curl machine with the pad of the lever on the back of your legs (just a few inches under the calves). Tip: Preferably use a leg curl machine that is angled as opposed to flat since an angled position is more favorable for hamstrings recruitment.",
   "Keeping the torso flat on the bench, ensure your legs are fully stretched and grab the side handles of the machine. Position your toes straight (or you can also use any of the other two stances described on the foot positioning section). This will be your starting position.",
   "As you exhale, curl your legs up as far as possible without lifting the upper legs from the pad. Once you hit the fully contracted position, hold it for a second.",
   "As you inhale, bring the legs back to the initial position. Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Romanian deadlift": {
  "steps": [
   "Put a barbell in front of you on the ground and grab it using a pronated (palms facing down) grip that a little wider than shoulder width. Tip: Depending on the weight used, you may need wrist wraps to perform the exercise and also a raised platform in order to allow for better range of motion.",
   "Bend the knees slightly and keep the shins vertical, hips back and back straight. This will be your starting position.",
   "Keeping your back and arms completely straight at all times, use your hips to lift the bar as you exhale. Tip: The movement should not be fast but steady and under control.",
   "Once you are standing completely straight up, lower the bar by pushing the hips back, only slightly bending the knees, unlike when squatting. Tip: Take a deep breath at the start of the movement and keep your chest up. Hold your breath as you lower and exhale as you complete the movement.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [
   "calves",
   "glutes",
   "lower_back"
  ],
  "level": "intermediate",
  "mechanic": "compound"
 },
 "Hip thrust": {
  "steps": [
   "Begin seated on the ground with a bench directly behind you. Have a loaded barbell over your legs. Using a fat bar or having a pad on the bar can greatly reduce the discomfort caused by this exercise.",
   "Roll the bar so that it is directly above your hips, and lean back against the bench so that your shoulder blades are near the top of it.",
   "Begin the movement by driving through your feet, extending your hips vertically through the bar. Your weight should be supported by your shoulder blades and your feet. Extend as far as possible, then reverse the motion to return to the starting position."
  ],
  "secondary": [
   "calves",
   "hamstrings"
  ],
  "level": "intermediate",
  "mechanic": "compound"
 },
 "Barbell hip thrust": {
  "steps": [
   "Begin seated on the ground with a bench directly behind you. Have a loaded barbell over your legs. Using a fat bar or having a pad on the bar can greatly reduce the discomfort caused by this exercise.",
   "Roll the bar so that it is directly above your hips, and lean back against the bench so that your shoulder blades are near the top of it.",
   "Begin the movement by driving through your feet, extending your hips vertically through the bar. Your weight should be supported by your shoulder blades and your feet. Extend as far as possible, then reverse the motion to return to the starting position."
  ],
  "secondary": [
   "calves",
   "hamstrings"
  ],
  "level": "intermediate",
  "mechanic": "compound"
 },
 "Cable glute kickback": {
  "steps": [
   "Kneel on the floor or an exercise mat and bend at the waist with your arms extended in front of you (perpendicular to the torso) in order to get into a kneeling push-up position but with the arms spaced at shoulder width. Your head should be looking forward and the bend of the knees should create a 90-degree angle between the hamstrings and the calves. This will be your starting position.",
   "As you exhale, lift up your right leg until the hamstrings are in line with the back while maintaining the 90-degree angle bend. Contract the glutes throughout this movement and hold the contraction at the top for a second. Tip: At the end of the movement the upper leg should be parallel to the floor while the calf should be perpendicular to it.",
   "Go back to the initial position as you inhale and now repeat with the left leg.",
   "Continue to alternate legs until all of the recommended repetitions have been performed."
  ],
  "secondary": [
   "hamstrings"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Hip adduction": {
  "steps": [
   "To begin, sit down on the adductor machine and select a weight you are comfortable with. When your legs are positioned properly on the leg pads of the machine, grip the handles on each side. Your entire upper body (from the waist up) should be stationary. This is the starting position.",
   "Slowly press against the machine with your legs to move them towards each other while exhaling.",
   "Feel the contraction for a second and begin to move your legs back to the starting position while breathing in. Note: Remember to keep your upper body stationary and avoid fast jerking motions in order to prevent any injuries from occurring.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [
   "glutes",
   "hamstrings"
  ],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Hip abduction": {
  "steps": [
   "To begin, sit down on the abductor machine and select a weight you are comfortable with. When your legs are positioned properly, grip the handles on each side. Your entire upper body (from the waist up) should be stationary. This is the starting position.",
   "Slowly press against the machine with your legs to move them away from each other while exhaling.",
   "Feel the contraction for a second and begin to move your legs back to the starting position while breathing in. Note: Remember to keep your upper body stationary to prevent any injuries from occurring.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [
   "glutes"
  ],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Standing calf raise": {
  "steps": [
   "Adjust the padded lever of the calf raise machine to fit your height.",
   "Place your shoulders under the pads provided and position your toes facing forward (or using any of the two other positions described at the beginning of the chapter). The balls of your feet should be secured on top of the calf block with the heels extending off it. Push the lever up by extending your hips and knees until your torso is standing erect. The knees should be kept with a slight bend; never locked. Toes should be facing forward, outwards or inwards as described at the beginning of the chapter. This will be your starting position.",
   "Raise your heels as you breathe out by extending your ankles as high as possible and flexing your calf. Ensure that the knee is kept stationary at all times. There should be no bending at any time. Hold the contracted position by a second before you start to go back down.",
   "Go back slowly to the starting position as you breathe in by lowering your heels as you bend the ankles until calves are stretched.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Seated calf raise": {
  "steps": [
   "Sit on the machine and place your toes on the lower portion of the platform provided with the heels extending off. Choose the toe positioning of your choice (forward, in, or out) as per the beginning of this chapter.",
   "Place your lower thighs under the lever pad, which will need to be adjusted according to the height of your thighs. Now place your hands on top of the lever pad in order to prevent it from slipping forward.",
   "Lift the lever slightly by pushing your heels up and release the safety bar. This will be your starting position.",
   "Slowly lower your heels by bending at the ankles until the calves are fully stretched. Inhale as you perform this movement.",
   "Raise the heels by extending the ankles as high as possible as you contract the calves and breathe out. Hold the top contraction for a second.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Smith machine calf raise": {
  "steps": [
   "Place a block or weight plate below the bar on the Smith machine. Set the bar to a position that best matches your height. Once the correct height is chosen and the bar is loaded, step onto the plates with the balls of your feet and place the bar on the back of your shoulders.",
   "Take the bar with both hands facing forward. Rotate the bar to unrack it. This will be your starting position.",
   "Raise your heels as high as possible by pushing off of the balls of your feet, flexing your calf at the top of the contraction. Your knees should remain extended. Hold the contracted position for a second before you start to go back down.",
   "Return slowly to the starting position as you breathe in while lowering your heels.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Leg press calf raise": {
  "steps": [
   "Using a leg press machine, sit down on the machine and place your legs on the platform directly in front of you at a medium (shoulder width) foot stance.",
   "Lower the safety bars holding the weighted platform in place and press the platform all the way up until your legs are fully extended in front of you without locking your knees. (Note: In some leg press units you can leave the safety bars on for increased safety. If your leg press unit allows for this, then this is the preferred method of performing the exercise.) Your torso and the legs should make perfect 90-degree angle. Now carefully place your toes and balls of your feet on the lower portion of the platform with the heels extending off. Toes should be facing forward, outwards or inwards as described at the beginning of the chapter. This will be your starting position.",
   "Press on the platform by raising your heels as you breathe out by extending your ankles as high as possible and flexing your calf. Ensure that the knee is kept stationary at all times. There should be no bending at any time. Hold the contracted position by a second before you start to go back down.",
   "Go back slowly to the starting position as you breathe in by lowering your heels as you bend the ankles until calves are stretched.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Crunch": {
  "steps": [
   "Lie flat on your back with your feet flat on the ground, or resting on a bench with your knees bent at a 90 degree angle. If you are resting your feet on a bench, place them three to four inches apart and point your toes inward so they touch.",
   "Now place your hands lightly on either side of your head keeping your elbows in. Tip: Don't lock your fingers behind your head.",
   "While pushing the small of your back down in the floor to better isolate your abdominal muscles, begin to roll your shoulders off the floor.",
   "Continue to push down as hard as you can with your lower back as you contract your abdominals and exhale. Your shoulders should come up off the floor only about four inches, and your lower back should remain on the floor. At the top of the movement, contract your abdominals hard and keep the contraction for a second. Tip: Focus on slow, controlled movement - don't cheat yourself by using momentum.",
   "After the one second contraction, begin to come down slowly again to the starting position as you inhale.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Cable crunch": {
  "steps": [
   "Kneel below a high pulley that contains a rope attachment.",
   "Grasp cable rope attachment and lower the rope until your hands are placed next to your face.",
   "Flex your hips slightly and allow the weight to hyperextend the lower back. This will be your starting position.",
   "With the hips stationary, flex the waist as you contract the abs so that the elbows travel towards the middle of the thighs. Exhale as you perform this portion of the movement and hold the contraction for a second.",
   "Slowly return to the starting position as you inhale. Tip: Make sure that you keep constant tension on the abs throughout the movement. Also, do not choose a weight so heavy that the lower back handles the brunt of the work.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Hanging leg raise": {
  "steps": [
   "Hang from a chin-up bar with both arms extended at arms length in top of you using either a wide grip or a medium grip. The legs should be straight down with the pelvis rolled slightly backwards. This will be your starting position.",
   "Raise your legs until the torso makes a 90-degree angle with the legs. Exhale as you perform this movement and hold the contraction for a second or so.",
   "Go back slowly to the starting position as you breathe in.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "expert",
  "mechanic": "isolation"
 },
 "Plank": {
  "steps": [
   "Get into a prone position on the floor, supporting your weight on your toes and your forearms. Your arms are bent and directly below the shoulder.",
   "Keep your body straight at all times, and hold this position as long as possible. To increase difficulty, an arm or leg can be raised."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Neutral grip lat pulldown": {
  "steps": [
   "Sit down on a pull-down machine with a wide bar attached to the top pulley. Make sure that you adjust the knee pad of the machine to fit your height. These pads will prevent your body from being raised by the resistance attached to the bar.",
   "Grab the bar with the palms facing forward using the prescribed grip. Note on grips: For a wide grip, your hands need to be spaced out at a distance wider than your shoulder width. For a medium grip, your hands need to be spaced out at a distance equal to your shoulder width and for a close grip at a distance smaller than your shoulder width.",
   "As you have both arms extended in front of you - while holding the bar at the chosen grip width - bring your torso back around 30 degrees or so while creating a curvature on your lower back and sticking your chest out. This is your starting position.",
   "As you breathe out, bring the bar down until it touches your upper chest by drawing the shoulders and the upper arms down and back. Tip: Concentrate on squeezing the back muscles once you reach the full contracted position. The upper torso should remain stationary (only the arms should move). The forearms should do no other work except for holding the bar; therefore do not try to pull the bar down using the forearms.",
   "After a second in the contracted position, while squeezing your shoulder blades together, slowly raise the bar back to the starting position when your arms are fully extended and the lats are fully stretched. Inhale during this portion of the movement.",
   "6. Repeat this motion for the prescribed amount of repetitions."
  ],
  "secondary": [
   "biceps",
   "upper_back",
   "rear_delts"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Single arm cable row": {
  "steps": [
   "To get into the starting position, first sit down on the machine and place your feet on the front platform or crossbar provided making sure that your knees are slightly bent and not locked.",
   "Lean over as you keep the natural alignment of your back and grab the single handle attachment with your left arm using a palms-down grip.",
   "With your arm extended pull back until your torso is at a 90-degree angle from your legs. Your back should be slightly arched and your chest should be sticking out. You should be feeling a nice stretch on your lat as you hold the bar in front of you. The right arm can be kept by the waist. This is the starting position of the exercise.",
   "Keeping the torso stationary, pull the handles back towards your torso while keeping the arms close to it as you rotate the wrist, so that by the time your hand is by your abdominals it is in a neutral position (palms facing the torso). Breathe out as you perform that movement. At that point you should be squeezing your back muscles hard.",
   "Hold that contraction for a second and slowly go back to the original position while breathing in. Tip: Remember to rotate the wrist as you go back to the starting position so that the palms are facing down again.",
   "Repeat for the recommended amount of repetitions and then perform the same movement with the right hand."
  ],
  "secondary": [
   "biceps",
   "lats",
   "traps"
  ],
  "level": "intermediate",
  "mechanic": "compound"
 },
 "Smith machine Romanian deadlift": {
  "steps": [
   "To begin, set the bar on the smith machine to a height that is around the middle of your thighs. Once the correct height is chosen and the bar is loaded, grasp the bar using a pronated (palms forward) grip that is shoulder width apart. You may need some wrist wraps if using a significant amount of weight.",
   "Lift the bar up by fully extending your arms while keeping your back straight. Stand with your torso straight and your legs spaced using a shoulder width or narrower stance. The knees should be slightly bent. This is your starting position.",
   "Keeping the knees stationary, lower the barbell to over the top of your feet by bending at the waist while keeping your back straight. Keep moving forward as if you were going to pick something from the floor until you feel a stretch on the hamstrings. Exhale as you perform this movement",
   "Start bringing your torso up straight again as soon as you feel the hamstrings stretch by extending your hips and waist until you are back at the starting position. Inhale as you perform this movement.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [
   "glutes",
   "lower_back"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Single arm high row": {
  "steps": [
   "Load an appropriate weight onto the pins and adjust the seat height so that you can just reach the handles above you. Adjust the knee pad to help keep you down. Grasp the handles with a pronated grip. This will be your starting position.",
   "Pull the handles towards your torso, retracting your shoulder blades as you flex the elbow.",
   "Pause at the bottom of the motion, and then slowly return the handles to the starting position.",
   "For multiple repetitions, avoid completely returning the weight to the stops to keep tension on the muscles being worked."
  ],
  "secondary": [
   "lats"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Dumbbell fly": {
  "steps": [
   "Lie down on a flat bench with a dumbbell on each hand resting on top of your thighs. The palms of your hand will be facing each other.",
   "Then using your thighs to help raise the dumbbells, lift the dumbbells one at a time so you can hold them in front of you at shoulder width with the palms of your hands facing each other. Raise the dumbbells up like you're pressing them, but stop and hold just before you lock out. This will be your starting position.",
   "With a slight bend on your elbows in order to prevent stress at the biceps tendon, lower your arms out at both sides in a wide arc until you feel a stretch on your chest. Breathe in as you perform this portion of the movement. Tip: Keep in mind that throughout the movement, the arms should remain stationary; the movement should only occur at the shoulder joint.",
   "Return your arms back to the starting position as you squeeze your chest muscles and breathe out. Tip: Make sure to use the same arc of motion used to lower the weights.",
   "Hold for a second at the contracted position and repeat the movement for the prescribed amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Incline dumbbell fly": {
  "steps": [
   "Hold a dumbbell on each hand and lie on an incline bench that is set to an incline angle of no more than 30 degrees.",
   "Extend your arms above you with a slight bend at the elbows.",
   "Now rotate the wrists so that the palms of your hands are facing you. Tip: The pinky fingers should be next to each other. This will be your starting position.",
   "As you breathe in, start to slowly lower the arms to the side while keeping the arms extended and while rotating the wrists until the palms of the hand are facing each other. Tip: At the end of the movement the arms will be by your side with the palms facing the ceiling.",
   "As you exhale start to bring the dumbbells back up to the starting position by reversing the motion and rotating the hands so that the pinky fingers are next to each other again. Tip: Keep in mind that the movement will only happen at the shoulder joint and at the wrist. There is no motion that happens at the elbow joint.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [
   "front_delts"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Low to high cable fly": {
  "steps": [
   "Set both pulleys low, take a handle in each hand and step forward.",
   "With the arms almost straight, bring the hands up and together to chin height.",
   "Squeeze the upper chest, then lower slowly."
  ],
  "secondary": [
   "front_delts"
  ],
  "level": null,
  "mechanic": "isolation"
 },
 "Decline chest press machine": {
  "steps": [
   "Set the seat so the handles line up with the lower chest.",
   "Keep the back on the pad and press forward and down.",
   "Return slowly to the stretch without resting the weight."
  ],
  "secondary": [
   "triceps",
   "front_delts"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Smith machine incline bench press": {
  "steps": [
   "Place an incline bench underneath the smith machine. Place the barbell at a height that you can reach when lying down and your arms are almost fully extended. Once the weight you need is selected, lie down on the incline bench and make sure your upper chest is aligned with the barbell. Using a pronated grip (palms facing forward) that is wider than shoulder width, unlock the bar from the rack and hold it straight over you with your arms locked. This will be your starting position.",
   "As you breathe in, come down slowly until you feel the bar on your upper chest.",
   "After a second pause, bring the bar back to the starting position as you breathe out and push the bar using your chest muscles. Lock your arms in the contracted position, hold for a second and then start coming down slowly again. Tip: It should take at least twice as long to go down than to come up.",
   "Repeat the movement for the prescribed amount of repetitions.",
   "When you are done, place the bar back in the rack."
  ],
  "secondary": [
   "front_delts",
   "triceps"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Dumbbell pullover": {
  "steps": [
   "Place a dumbbell standing up on a flat bench.",
   "Ensuring that the dumbbell stays securely placed at the top of the bench, lie perpendicular to the bench (torso across it as in forming a cross) with only your shoulders lying on the surface. Hips should be below the bench and legs bent with feet firmly on the floor. The head will be off the bench as well.",
   "Grasp the dumbbell with both hands and hold it straight over your chest at arms length. Both palms should be pressing against the underside one of the sides of the dumbbell. This will be your starting position. Caution: Always ensure that the dumbbell used for this exercise is secure. Using a dumbbell with loose plates can result in the dumbbell falling apart and falling on your face.",
   "While keeping your arms straight, lower the weight slowly in an arc behind your head while breathing in until you feel a stretch on the chest.",
   "At that point, bring the dumbbell back to the starting position using the arc through which the weight was lowered and exhale as you perform this movement.",
   "Hold the weight on the initial position for a second and repeat the motion for the prescribed number of repetitions."
  ],
  "secondary": [
   "lats",
   "front_delts",
   "triceps"
  ],
  "level": "intermediate",
  "mechanic": "compound"
 },
 "Incline push-up": {
  "steps": [
   "Stand facing bench or sturdy elevated platform. Place hands on edge of bench or platform, slightly wider than shoulder width.",
   "Position forefoot back from bench or platform with arms and body straight. Arms should be perpendicular to body. Keeping body straight, lower chest to edge of box or platform by bending arms.",
   "Push body up until arms are extended. Repeat."
  ],
  "secondary": [
   "front_delts",
   "triceps"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Decline push-up": {
  "steps": [
   "Lie on the floor face down and place your hands about 36 inches apart while holding your torso up at arms length. Move your feet up to a box or bench. This will be your starting position.",
   "Next, lower yourself downward until your chest almost touches the floor as you inhale.",
   "Now breathe out and press your upper body back up to the starting position while squeezing your chest.",
   "After a brief pause at the top contracted position, you can begin to lower yourself downward again for as many repetitions as needed."
  ],
  "secondary": [
   "front_delts",
   "triceps"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Chin-up": {
  "steps": [
   "Grab the pull-up bar with the palms facing your torso and a grip closer than the shoulder width.",
   "As you have both arms extended in front of you holding the bar at the chosen grip width, keep your torso as straight as possible while creating a curvature on your lower back and sticking your chest out. This is your starting position. Tip: Keeping the torso as straight as possible maximizes biceps stimulation while minimizing back involvement.",
   "As you breathe out, pull your torso up until your head is around the level of the pull-up bar. Concentrate on using the biceps muscles in order to perform the movement. Keep the elbows close to your body. Tip: The upper torso should remain stationary as it moves through space and only the arms should move. The forearms should do no other work other than hold the bar.",
   "After a second of squeezing the biceps in the contracted position, slowly lower your torso back to the starting position; when your arms are fully extended. Breathe in as you perform this portion of the movement.",
   "Repeat this motion for the prescribed amount of repetitions."
  ],
  "secondary": [
   "biceps",
   "forearms",
   "upper_back"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Neutral grip pull-up": {
  "steps": [
   "Start by placing the middle of the V-bar in the middle of the pull-up bar (assuming that the pull-up station you are using does not have neutral grip handles). The V-Bar handles will be facing down so that you can hang from the pull-up bar through the use of the handles.",
   "Once you securely place the V-bar, take a hold of the bar from each side and hang from it. Stick your chest out and lean yourself back slightly in order to better engage the lats. This will be your starting position.",
   "Using your lats, pull your torso up while leaning your head back slightly so that you do not hit yourself with the chin-up bar. Continue until your chest nearly touches the V-bar. Exhale as you execute this motion.",
   "After a second hold on the contracted position, slowly lower your body back to the starting position as you breathe in.",
   "Repeat for the prescribed number of repetitions."
  ],
  "secondary": [
   "biceps",
   "upper_back",
   "rear_delts"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Assisted pull-up machine": {
  "steps": [
   "Set the assistance: the heavier the stack, the more the machine lifts you.",
   "Kneel on the pad and pull until the chin is over the handles.",
   "Lower slowly until the arms are straight."
  ],
  "secondary": [
   "upper_back",
   "biceps"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Single arm lat pulldown": {
  "steps": [
   "Select an appropriate weight and adjust the knee pad to help keep you down. Grasp the handle with a pronated grip. This will be your starting position.",
   "Pull the handle down, squeezing your elbow to your side as you flex the elbow.",
   "Pause at the bottom of the motion, and then slowly return the handle to the starting position.",
   "For multiple repetitions, avoid completely returning the weight to keep tension on the muscles being worked."
  ],
  "secondary": [
   "biceps",
   "upper_back"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Lat pullover machine": {
  "steps": [
   "Set the seat so the shoulders line up with the pivot of the machine.",
   "Drive the elbows down and forward to the stomach.",
   "Return slowly until the lats are stretched."
  ],
  "secondary": [
   "chest",
   "triceps"
  ],
  "level": null,
  "mechanic": "isolation"
 },
 "High row machine": {
  "steps": [
   "Sit with the chest on the pad and take the handles above you.",
   "Pull the elbows down and back and squeeze the shoulder blades.",
   "Return slowly until the arms are straight."
  ],
  "secondary": [
   "upper_back",
   "rear_delts",
   "biceps"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Pendlay row": {
  "steps": [
   "Start with the bar on the floor, the torso parallel to it, the back flat and the hands wider than the shoulders.",
   "Pull the bar fast to the lower chest without raising the torso.",
   "Put the bar back on the floor on every rep."
  ],
  "secondary": [
   "lats",
   "rear_delts",
   "biceps",
   "lower_back"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Seal row": {
  "steps": [
   "Lie face down on a raised bench with the bar at arm's length.",
   "Pull the bar towards the bench and squeeze the shoulder blades.",
   "Lower slowly. The lower back stays at rest."
  ],
  "secondary": [
   "lats",
   "rear_delts",
   "biceps"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Landmine row": {
  "steps": [
   "Fix one end of the bar in a corner or a landmine, lean forward and keep the back flat.",
   "Pull the load to the stomach with the elbows close to the body.",
   "Lower under control without rounding the back."
  ],
  "secondary": [
   "lats",
   "rear_delts",
   "biceps",
   "lower_back"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Chest supported dumbbell row": {
  "steps": [
   "Using a neutral grip, lean into an incline bench.",
   "Take a dumbbell in each hand with a neutral grip, beginning with the arms straight. This will be your starting position.",
   "Retract the shoulder blades and flex the elbows to row the dumbbells to your side.",
   "Pause at the top of the motion, and then return to the starting position."
  ],
  "secondary": [
   "biceps",
   "forearms",
   "lats",
   "rear_delts"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Smith machine row": {
  "steps": [
   "Set the barbell attached to the smith machine to a height that is about 2 inches below your knees.",
   "Bend your knees slightly and bring your torso forward, by bending at the waist, while keeping the back straight until it is almost parallel to the floor. Tip: Make sure that you keep the head up.",
   "Now grasp the barbell using an overhand (pronated) grip and unlock it from the smith machine rack. Then let it hang directly in front of you as your arms hang extended perpendicular to the floor and your torso. This is your starting position.",
   "While keeping the torso stationary, lift the barbell as you breathe out, keeping the elbows close to the body and not doing any force with the forearm other than holding the weights. On the top contracted position, squeeze the back muscles and hold for a second.",
   "Slowly lower the weight again to the starting position as you inhale.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [
   "biceps",
   "lats",
   "rear_delts"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Inverted row": {
  "steps": [
   "Position a bar in a rack to about waist height. You can also use a smith machine.",
   "Take a wider than shoulder width grip on the bar and position yourself hanging underneath the bar. Your body should be straight with your heels on the ground with your arms fully extended. This will be your starting position.",
   "Begin by flexing the elbow, pulling your chest towards the bar. Retract your shoulder blades as you perform the movement.",
   "Pause at the top of the motion, and return yourself to the start position.",
   "Repeat for the desired number of repetitions."
  ],
  "secondary": [
   "lats"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Hyperextension": {
  "steps": [
   "Lie face down on a hyperextension bench, tucking your ankles securely under the footpads.",
   "Adjust the upper pad if possible so your upper thighs lie flat across the wide pad, leaving enough room for you to bend at the waist without any restriction.",
   "With your body straight, cross your arms in front of you (my preference) or behind your head. This will be your starting position. Tip: You can also hold a weight plate for extra resistance in front of you under your crossed arms.",
   "Start bending forward slowly at the waist as far as you can while keeping your back flat. Inhale as you perform this movement. Keep moving forward until you feel a nice stretch on the hamstrings and you can no longer keep going without a rounding of the back. Tip: Never round the back as you perform this exercise. Also, some people can go farther than others. The key thing is that you go as far as your body allows you to without rounding the back.",
   "Slowly raise your torso back to the initial position as you inhale. Tip: Avoid the temptation to arch your back past a straight line. Also, do not swing the torso at any time in order to protect the back from injury.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [
   "glutes",
   "hamstrings"
  ],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Rack pull": {
  "steps": [
   "Set up in a power rack with the bar on the pins. The pins should be set to the desired point; just below the knees, just above, or in the mid thigh position. Position yourself against the bar in proper deadlifting position. Your feet should be under your hips, your grip shoulder width, back arched, and hips back to engage the hamstrings. Since the weight is typically heavy, you may use a mixed grip, a hook grip, or use straps to aid in holding the weight.",
   "With your head looking forward, extend through the hips and knees, pulling the weight up and back until lockout. Be sure to pull your shoulders back as you complete the movement.",
   "Return the weight to the pins and repeat."
  ],
  "secondary": [
   "forearms",
   "glutes",
   "hamstrings",
   "traps"
  ],
  "level": "intermediate",
  "mechanic": "compound"
 },
 "Dumbbell push press": {
  "steps": [
   "Stand with the dumbbells at the shoulders and brace the core.",
   "Dip slightly at the knees, then drive with the legs and press overhead.",
   "Bring the dumbbells back to the shoulders and soften the knees."
  ],
  "secondary": [
   "side_delts",
   "triceps",
   "quads",
   "glutes"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Standing dumbbell shoulder press": {
  "steps": [
   "Standing with your feet shoulder width apart, take a dumbbell in each hand. Raise the dumbbells to head height, the elbows out and about 90 degrees. This will be your starting position.",
   "Maintaining strict technique with no leg drive or leaning back, extend through the elbow to raise the weights together directly above your head.",
   "Pause, and slowly return the weight to the starting position."
  ],
  "secondary": [
   "triceps"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Smith machine shoulder press": {
  "steps": [
   "To begin, place a flat bench (or preferably one with back support) underneath a smith machine. Position the barbell at a height so that when seated on the flat bench, the arms must be almost fully extended to reach the barbell.",
   "Once you have the correct height, sit slightly in behind the barbell so that there is an imaginary straight line from the tip of your nose to the barbell. Your feet should be stationary. Grab the barbell with the palms facing forward, unlock it and lift it up so that your arms are fully extended. This is the starting position.",
   "Slowly begin to lower the barbell until it is level with your chin while inhaling.",
   "Then lift the barbell back to the starting position using your shoulders while exhaling.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [
   "triceps"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Landmine press": {
  "steps": [
   "Fix one end of the bar on the floor and hold the other end in front of the shoulder.",
   "Press the bar up and forward.",
   "Return slowly to the shoulder with the core braced."
  ],
  "secondary": [
   "chest",
   "triceps",
   "abs"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Cable front raise": {
  "steps": [
   "Select the weight on a low pulley machine and grasp the single hand cable attachment that is attached to the low pulley with your left hand.",
   "Face away from the pulley and put your arm straight down with the hand cable attachment in front of your thighs at arms' length with the palms of the hand facing your thighs. This will be your starting position.",
   "While maintaining the torso stationary (no swinging), lift the left arm to the front with a slight bend on the elbow and the palms of the hand always faces down. Continue to go up until you arm is slightly above parallel to the floor. Exhale as you execute this portion of the movement and pause for a second at the top.",
   "Now as you inhale lower the arm back down slowly to the starting position.",
   "Once all of the recommended amount of repetitions have been performed for this arm, switch arms and perform the exercise with the right one."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Plate front raise": {
  "steps": [
   "While standing straight, hold a barbell plate in both hands at the 3 and 9 o'clock positions. Your palms should be facing each other and your arms should be extended and locked with a slight bend at the elbows and the plate should be down near your waist in front of you as far as you can go. Tip: The arms will remain in this position throughout the exercise. This will be your starting position.",
   "Slowly raise the plate as you exhale until it is a little above shoulder level. Hold the contraction for a second. Tip: make sure that you do not swing the weight or bend at the elbows. Your torso should remain stationary throughout the movement as well.",
   "As you inhale, slowly lower the plate back down to the starting position.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "intermediate",
  "mechanic": "isolation"
 },
 "Upright row": {
  "steps": [
   "Grasp a barbell with an overhand grip that is slightly less than shoulder width. The bar should be resting on the top of your thighs with your arms extended and a slight bend in your elbows. Your back should also be straight. This will be your starting position.",
   "Now exhale and use the sides of your shoulders to lift the bar, raising your elbows up and to the side. Keep the bar close to your body as you raise it. Continue to lift the bar until it nearly touches your chin. Tip: Your elbows should drive the motion, and should always be higher than your forearms. Remember to keep your torso stationary and pause for a second at the top of the movement.",
   "Lower the bar back down slowly to the starting position. Inhale as you perform this portion of the movement.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [
   "traps"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Cable upright row": {
  "steps": [
   "Grasp a straight bar cable attachment that is attached to a low pulley with a pronated (palms facing your thighs) grip that is slightly less than shoulder width. The bar should be resting on top of your thighs. Your arms should be extended with a slight bend at the elbows and your back should be straight. This will be your starting position.",
   "Use your side shoulders to lift the cable bar as you exhale. The bar should be close to the body as you move it up. Continue to lift it until it nearly touches your chin. Tip: Your elbows should drive the motion. As you lift the bar, your elbows should always be higher than your forearms. Also, keep your torso stationary and pause for a second at the top of the movement.",
   "Lower the bar back down slowly to the starting position. Inhale as you perform this portion of the movement.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [
   "traps"
  ],
  "level": "intermediate",
  "mechanic": "compound"
 },
 "Leaning cable lateral raise": {
  "steps": [
   "Hold the cable column with one hand and lean away from it.",
   "Raise the other arm to the side up to shoulder height.",
   "Lower slowly. Switch sides."
  ],
  "secondary": [
   "traps"
  ],
  "level": null,
  "mechanic": "isolation"
 },
 "Seated rear delt fly": {
  "steps": [
   "Place a couple of dumbbells looking forward in front of a flat bench.",
   "Sit on the end of the bench with your legs together and the dumbbells behind your calves.",
   "Bend at the waist while keeping the back straight in order to pick up the dumbbells. The palms of your hands should be facing each other as you pick them. This will be your starting position.",
   "Keeping your torso forward and stationary, and the arms slightly bent at the elbows, lift the dumbbells straight to the side until both arms are parallel to the floor. Exhale as you lift the weights. (Note: avoid swinging the torso or bringing the arms back as opposed to the side.)",
   "After a one second contraction at the top, slowly lower the dumbbells back to the starting position.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "intermediate",
  "mechanic": "isolation"
 },
 "Trap bar shrug": {
  "steps": [
   "Stand inside the trap bar with the arms straight.",
   "Raise the shoulders towards the ears without bending the elbows.",
   "Hold for a second, then lower slowly."
  ],
  "secondary": [
   "forearms",
   "upper_back"
  ],
  "level": null,
  "mechanic": "isolation"
 },
 "Machine preacher curl": {
  "steps": [
   "Sit down on the Preacher Curl Machine and select the weight.",
   "Place the back of your upper arms (your triceps) on the preacher pad provided and grab the handles using an underhand grip (palms facing up). Tip: Make sure that when you place the arms on the pad you keep the elbows in. This will be your starting position.",
   "Now lift the handles as you exhale and you contract the biceps. At the top of the position make sure that you hold the contraction for a second. Tip: Only the forearms should move. The upper arms should remain stationary and on the pad at all times.",
   "Lower the handles slowly back to the starting position as you inhale.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Dumbbell preacher curl": {
  "steps": [
   "Grab a dumbbell with the right arm and place the upper arm on top of the preacher bench or the incline bench. The dumbbell should be held at shoulder length. This will be your starting position.",
   "As you breathe in, slowly lower the dumbbell until your upper arm is extended and the biceps is fully stretched.",
   "As you exhale, use the biceps to curl the weight up until your biceps is fully contracted and the dumbbell is at shoulder height. Again, remember that to ensure full contraction you need to bring that small finger higher than the thumb.",
   "Squeeze the biceps hard for a second at the contracted position and repeat for the recommended amount of repetitions.",
   "Switch arms and repeat the movement."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Seated dumbbell curl": {
  "steps": [
   "Sit on a flat bench with a dumbbell on each hand being held at arms length. The elbows should be close to the torso.",
   "Rotate the palms of the hands so that they are facing your torso. This will be your starting position.",
   "While holding the upper arm stationary, curl the weights and start twisting the wrists once the dumbbells pass your thighs so that the palms of your hands face forward at the end of the movement. Make sure that you contract the biceps as you breathe out and make sure that only the forearms move. Continue the movement until your biceps are fully contracted and the dumbbells are at shoulder level. Hold the contracted position for a second as you squeeze the biceps.",
   "Slowly begin to bring the dumbbells back to the starting position as your breathe in and as you rotate the wrists back to a neutral grip.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Rope hammer curl": {
  "steps": [
   "Attach a rope attachment to a low pulley and stand facing the machine about 12 inches away from it.",
   "Grasp the rope with a neutral (palms-in) grip and stand straight up keeping the natural arch of the back and your torso stationary.",
   "Put your elbows in by your side and keep them there stationary during the entire movement. Tip: Only the forearms should move; not your upper arms. This will be your starting position.",
   "Using your biceps, pull your arms up as you exhale until your biceps touch your forearms. Tip: Remember to keep the elbows in and your upper arms stationary.",
   "After a 1 second contraction where you squeeze your biceps, slowly start to bring the weight back to the original position.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Cable triceps kickback": {
  "steps": [
   "Face the low pulley, lean forward and keep the elbow at your side, bent at 90°.",
   "Straighten the arm behind you without moving the elbow.",
   "Squeeze the triceps, then return slowly. Switch sides."
  ],
  "secondary": [
   "rear_delts"
  ],
  "level": null,
  "mechanic": "isolation"
 },
 "Dumbbell skull crusher": {
  "steps": [
   "Lie on a flat bench while holding two dumbbells directly in front of you. Your arms should be fully extended at a 90-degree angle from your torso and the floor. The palms should be facing in and the elbows should be tucked in. This is the starting position.",
   "As you breathe in and you keep the upper arms stationary with the elbows in, slowly lower the weight until the dumbbells are near your ears.",
   "At that point, while keeping the elbows in and the upper arms stationary, use the triceps to bring the weight back up to the starting position as you breathe out.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [
   "chest",
   "front_delts"
  ],
  "level": "intermediate",
  "mechanic": "isolation"
 },
 "Reverse grip pushdown": {
  "steps": [
   "Start by setting a bar attachment (straight or e-z) on a high pulley machine.",
   "Facing the bar attachment, grab it with the palms facing up (supinated grip) at shoulder width. Lower the bar by using your lats until your arms are fully extended by your sides. Tip: Elbows should be in by your sides and your feet should be shoulder width apart from each other. This is the starting position.",
   "Slowly elevate the bar attachment up as you inhale so it is aligned with your chest. Only the forearms should move and the elbows/upper arms should be stationary by your side at all times.",
   "Then begin to lower the cable bar back down to the original staring position while exhaling and contracting the triceps hard.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Dumbbell overhead triceps extension": {
  "steps": [
   "Sit down on a bench with back support and grasp a dumbbell with both hands and hold it overhead at arm's length. Tip: a better way is to have somebody hand it to you especially if it is very heavy. The resistance should be resting in the palms of your hands with your thumbs around it. The palm of the hand should be facing inward. This will be your starting position.",
   "Keeping your upper arms close to your head (elbows in) and perpendicular to the floor, lower the resistance in a semi-circular motion behind your head until your forearms touch your biceps. Tip: The upper arms should remain stationary and only the forearms should move. Breathe in as you perform this step.",
   "Go back to the starting position by using the triceps to raise the dumbbell. Breathe out as you perform this step.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Triceps extension machine": {
  "steps": [
   "Adjust the seat to the appropriate height and make your weight selection. Place your upper arms against the pads and grasp the handles. This will be your starting position.",
   "Perform the movement by extending the elbow, pulling your lower arm away from your upper arm.",
   "Pause at the completion of the movement, and then slowly return the weight to the starting position.",
   "Avoid returning the weight all the way to the stops until the set is complete to keep tension on the muscles being worked."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Bench dips": {
  "steps": [
   "For this exercise you will need to place a bench behind your back. With the bench perpendicular to your body, and while looking away from it, hold on to the bench on its edge with the hands fully extended, separated at shoulder width. The legs will be extended forward, bent at the waist and perpendicular to your torso. This will be your starting position.",
   "Slowly lower your body as you inhale by bending at the elbows until you lower yourself far enough to where there is an angle slightly smaller than 90 degrees between the upper arm and the forearm. Tip: Keep the elbows as close as possible throughout the movement. Forearms should always be pointing down.",
   "Using your triceps to bring your torso up again, lift yourself back to the starting position.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [
   "chest",
   "front_delts"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Diamond push-up": {
  "steps": [
   "Lie on the floor face down and place your hands closer than shoulder width for a close hand position. Make sure that you are holding your torso up at arms' length.",
   "Lower yourself until your chest almost touches the floor as you inhale.",
   "Using your triceps and some of your pectoral muscles, press your upper body back up to the starting position and squeeze your chest. Breathe out as you perform this step.",
   "After a second pause at the contracted position, repeat the movement for the prescribed amount of repetitions."
  ],
  "secondary": [
   "chest",
   "front_delts"
  ],
  "level": "intermediate",
  "mechanic": "compound"
 },
 "Reverse wrist curl": {
  "steps": [
   "Start out by placing two dumbbells on the floor in front of a flat bench.",
   "Sit down on the edge of the flat bench with your legs at about shoulder width apart. Make sure to keep your feet on the floor.",
   "Use your arms to grab both of the dumbbells and bring them up so that your forearms are resting against your thighs with the palms of the hands facing down. Your wrists should be hanging over the edge of your thighs.",
   "Start out by curling your wrist upwards and exhaling.",
   "Slowly lower your wrists back down to the starting position while inhaling. Make sure to inhale during this part of the exercise. Tip: Your forearms should be stationary as your wrist is the only movement needed to perform this exercise.",
   "Repeat for the recommended amount of repetitions.",
   "When finished, simply lower the dumbbells to the floor."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Wrist roller": {
  "steps": [
   "To begin, stand straight up grabbing a wrist roller using a pronated grip (palms facing down). Your feet should be shoulder width apart.",
   "Slowly lift both arms until they are fully extended and parallel to the floor in front of you. Note: Make sure the rope is not wrapped around the roller. Your entire body should be stationary except for the forearms. This is the starting position.",
   "Rotate one wrist at a time in an upward motion to bring the weight up to the bar by rolling the rope around the roller.",
   "Once the weight has reached the bar, slowly begin to lower the weight back down by rotating the wrist in a downward motion until the weight reaches the starting position.",
   "Repeat for the prescribed amount of repetitions in your program."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Dead hang": {
  "steps": [
   "Hang from the bar with the hands shoulder-width apart and the arms straight.",
   "Keep the shoulders active and breathe calmly.",
   "Hold as long as you can. Log seconds instead of reps."
  ],
  "secondary": [
   "lats",
   "upper_back"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Farmer walk": {
  "steps": [
   "There are various implements that can be used for the farmers walk. These can also be performed with heavy dumbbells or short bars if these implements aren't available. Begin by standing between the implements.",
   "After gripping the handles, lift them up by driving through your heels, keeping your back straight and your head up.",
   "Walk taking short, quick steps, and don't forget to breathe. Move for a given distance, typically 50-100 feet, as fast as possible."
  ],
  "secondary": [
   "abs",
   "glutes",
   "hamstrings",
   "lower_back",
   "quads",
   "traps"
  ],
  "level": "intermediate",
  "mechanic": "compound"
 },
 "Goblet squat": {
  "steps": [
   "Stand holding a light kettlebell by the horns close to your chest. This will be your starting position.",
   "Squat down between your legs until your hamstrings are on your calves. Keep your chest and head up and your back straight.",
   "At the bottom position, pause and use your elbows to push your knees out. Return to the starting position, and repeat for 10-20 repetitions."
  ],
  "secondary": [
   "calves",
   "glutes",
   "hamstrings"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Front squat": {
  "steps": [
   "This exercise is best performed inside a squat rack for safety purposes. To begin, first set the bar on a rack that best matches your height. Once the correct height is chosen and the bar is loaded, bring your arms up under the bar while keeping the elbows high and the upper arm slightly above parallel to the floor. Rest the bar on top of the deltoids and cross your arms while grasping the bar for total control.",
   "Lift the bar off the rack by first pushing with your legs and at the same time straightening your torso.",
   "Step away from the rack and position your legs using a shoulder width medium stance with the toes slightly pointed out. Keep your head up at all times as looking down will get you off balance and also maintain a straight back. This will be your starting position. (Note: For the purposes of this discussion we will use the medium stance described above which targets overall development; however you can choose any of the three stances described in the foot positioning section).",
   "Begin to slowly lower the bar by bending the knees as you maintain a straight posture with the head up. Continue down until the angle between the upper leg and the calves becomes slightly less than 90-degrees (which is the point in which the upper legs are below parallel to the floor). Inhale as you perform this portion of the movement. Tip: If you performed the exercise correctly, the front of the knees should make an imaginary straight line with the toes that is perpendicular to the front. If your knees are past that imaginary line (if they are past your toes) then you are placing undue stress on the knee and the exercise has been performed incorrectly.",
   "Begin to raise the bar as you exhale by pushing the floor mainly with the middle of your foot as you straighten the legs again and go back to the starting position.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [
   "calves",
   "glutes",
   "hamstrings"
  ],
  "level": "expert",
  "mechanic": "compound"
 },
 "Bodyweight squat": {
  "steps": [
   "Stand with your feet shoulder width apart. You can place your hands behind your head. This will be your starting position.",
   "Begin the movement by flexing your knees and hips, sitting back with your hips.",
   "Continue down to full depth if you are able,and quickly reverse the motion until you return to the starting position. As you squat, keep your head and chest up and push your knees out."
  ],
  "secondary": [
   "glutes",
   "hamstrings"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Pendulum squat": {
  "steps": [
   "Put the back and shoulders on the pads and the feet in the middle of the platform.",
   "Release the machine and go as deep as you can with the heels down.",
   "Drive up without locking the knees."
  ],
  "secondary": [
   "glutes",
   "adductors"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Belt squat": {
  "steps": [
   "Hook the belt around the hips and stand on the platform with the feet shoulder-width apart.",
   "Squat down with the torso upright.",
   "Drive up through the heels. The back carries no load."
  ],
  "secondary": [
   "glutes",
   "adductors",
   "hamstrings"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Single leg press": {
  "steps": [
   "Put one foot in the middle of the platform and the other on the floor, with the back on the pad.",
   "Lower until the knee is at 90° without lifting the hips.",
   "Press without locking the knee. Switch legs."
  ],
  "secondary": [
   "glutes",
   "adductors",
   "hamstrings"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Horizontal leg press": {
  "steps": [
   "Set the seat so the knees start at 90° and place the feet shoulder-width apart.",
   "Press the platform away with the back on the pad.",
   "Return slowly without resting the weight."
  ],
  "secondary": [
   "glutes",
   "adductors",
   "hamstrings"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Single leg extension": {
  "steps": [
   "Seat yourself in the machine and adjust it so that you are positioned properly. The pad should be against the lower part of the shin but not in contact with the ankle. Adjust the seat so that the pivot point is in line with your knee. Select a weight appropriate for your abilities.",
   "Maintaining good posture, fully extend one leg, pausing at the top of the motion.",
   "Return to the starting position without letting the weight stop, keeping tension on the muscle.",
   "Repeat for the desired number of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Reverse lunge": {
  "steps": [
   "Stand with your torso upright holding two dumbbells in your hands by your sides. This will be your starting position.",
   "Step backward with your right leg around two feet or so from the left foot and lower your upper body down, while keeping the torso upright and maintaining balance. Inhale as you go down. Tip: As in the other exercises, do not allow your knee to go forward beyond your toes as you come down, as this will put undue stress on the knee joint. Make sure that you keep your front shin perpendicular to the ground. Keep the torso upright during the lunge; flexible hip flexors are important. A long lunge emphasizes the Gluteus Maximus; a short lunge emphasizes Quadriceps.",
   "Push up and go back to the starting position as you exhale. Tip: Use the ball of your feet to push in order to accentuate the quadriceps. To focus on the glutes, press with your heels.",
   "Now repeat with the opposite leg."
  ],
  "secondary": [
   "calves",
   "glutes",
   "hamstrings"
  ],
  "level": "intermediate",
  "mechanic": "compound"
 },
 "Trap bar deadlift": {
  "steps": [
   "For this exercise load a trap bar, also known as a hex bar, to an appropriate weight resting on the ground. Stand in the center of the apparatus and grasp both handles.",
   "Lower your hips, look forward with your head and keep your chest up.",
   "Begin the movement by driving through the heels and extend your hips and knees. Avoid rounding your back at all times.",
   "At the completion of the movement, lower the weight back to the ground under control."
  ],
  "secondary": [
   "glutes",
   "hamstrings"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Box jump": {
  "steps": [
   "Begin with a box of an appropriate height 1-2 feet in front of you. Stand with your feet should width apart. This will be your starting position.",
   "Perform a short squat in preparation for jumping, swinging your arms behind you.",
   "Rebound out of this position, extending through the hips, knees, and ankles to jump as high as possible. Swing your arms forward and up.",
   "Land on the box with the knees bent, absorbing the impact through the legs. You can jump from the box back to the ground, or preferably step down one leg at a time."
  ],
  "secondary": [
   "hamstrings",
   "abductors",
   "adductors",
   "calves",
   "glutes"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Burpee": {
  "steps": [
   "From standing, put the hands on the floor and jump the feet back.",
   "Do a push-up, then jump the feet back under you.",
   "Jump up with the arms overhead and go again."
  ],
  "secondary": [
   "chest",
   "front_delts",
   "abs",
   "triceps",
   "glutes"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Single leg curl": {
  "steps": [
   "Set the machine so the knee lines up with the pivot and the thighs are held down.",
   "Curl one leg and squeeze the hamstrings.",
   "Return slowly. Switch legs."
  ],
  "secondary": [
   "calves"
  ],
  "level": null,
  "mechanic": "isolation"
 },
 "Nordic curl": {
  "steps": [
   "Kneel with the ankles held down and the body straight from knees to head.",
   "Lower yourself forward as slowly as you can.",
   "Catch yourself with the hands and push back up."
  ],
  "secondary": [
   "glutes",
   "calves",
   "lower_back"
  ],
  "level": null,
  "mechanic": "isolation"
 },
 "Dumbbell stiff leg deadlift": {
  "steps": [
   "Grasp a couple of dumbbells holding them by your side at arm's length.",
   "Stand with your torso straight and your legs spaced using a shoulder width or narrower stance. The knees should be slightly bent. This is your starting position.",
   "Keeping the knees stationary, lower the dumbbells to over the top of your feet by bending at the waist while keeping your back straight. Keep moving forward as if you were going to pick something from the floor until you feel a stretch on the hamstrings. Exhale as you perform this movement",
   "Start bringing your torso up straight again by extending your hips and waist until you are back at the starting position. Inhale as you perform this movement.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [
   "glutes",
   "lower_back"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Single leg Romanian deadlift": {
  "steps": [
   "Stand on one leg with the dumbbells in front of you and the knee slightly bent.",
   "Lean forward and reach the other leg back, with the back flat.",
   "Come up by squeezing the glute. Switch legs."
  ],
  "secondary": [
   "glutes",
   "lower_back"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Good morning": {
  "steps": [
   "Begin with a bar on a rack at shoulder height. Rack the bar across the rear of your shoulders as you would a power squat, not on top of your shoulders. Keep your back tight, shoulder blades pinched together, and your knees slightly bent. Step back from the rack.",
   "Begin by bending at the hips, moving them back as you bend over to near parallel. Keep your back arched and your cervical spine in proper alignment.",
   "Reverse the motion by extending through the hips with your glutes and hamstrings. Continue until you have returned to the starting position."
  ],
  "secondary": [
   "abs",
   "glutes",
   "lower_back"
  ],
  "level": "intermediate",
  "mechanic": "compound"
 },
 "Sumo deadlift": {
  "steps": [
   "Begin with a bar loaded on the ground. Approach the bar so that the bar intersects the middle of the feet. The feet should be set very wide, near the collars. Bend at the hips to grip the bar. The arms should be directly below the shoulders, inside the legs, and you can use a pronated grip, a mixed grip, or hook grip. Relax the shoulders, which in effect lengthens your arms.",
   "Take a breath, and then lower your hips, looking forward with your head with your chest up. Drive through the floor, spreading your feet apart, with your weight on the back half of your feet. Extend through the hips and knees.",
   "As the bar passes through the knees, lean back and drive the hips into the bar, pulling your shoulder blades together.",
   "Return the weight to the ground by bending at the hips and controlling the weight on the way down."
  ],
  "secondary": [
   "hamstrings",
   "adductors",
   "forearms",
   "lower_back",
   "upper_back",
   "quads",
   "traps"
  ],
  "level": "intermediate",
  "mechanic": "compound"
 },
 "Kettlebell swing": {
  "steps": [
   "Stand with the feet wider than the shoulders, the kettlebell in front of you and the back flat.",
   "Swing it back between the legs by pushing the hips back.",
   "Snap the hips forward and let the kettlebell float up to chest height."
  ],
  "secondary": [
   "hamstrings",
   "calves",
   "lower_back"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Barbell glute bridge": {
  "steps": [
   "Begin seated on the ground with a loaded barbell over your legs. Using a fat bar or having a pad on the bar can greatly reduce the discomfort caused by this exercise. Roll the bar so that it is directly above your hips, and lay down flat on the floor.",
   "Begin the movement by driving through with your heels, extending your hips vertically through the bar. Your weight should be supported by your upper back and the heels of your feet.",
   "Extend as far as possible, then reverse the motion to return to the starting position."
  ],
  "secondary": [
   "calves",
   "hamstrings"
  ],
  "level": "intermediate",
  "mechanic": "compound"
 },
 "Single leg hip thrust": {
  "steps": [
   "Put the upper back on the bench, one foot on the floor and the other leg in the air.",
   "Raise the hips by pushing through the heel.",
   "Squeeze the glute, then lower slowly. Switch legs."
  ],
  "secondary": [
   "hamstrings",
   "abs"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Cable pull through": {
  "steps": [
   "Begin standing a few feet in front of a low pulley with a rope or handle attached. Face away from the machine, straddling the cable, with your feet set wide apart.",
   "Begin the movement by reaching through your legs as far as possible, bending at the hips. Keep your knees slightly bent. Keeping your arms straight, extend through the hip to stand straight up. Avoid pulling upward through the shoulders; all of the motion should originate through the hips."
  ],
  "secondary": [
   "hamstrings",
   "lower_back"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Glute kickback machine": {
  "steps": [
   "Rest the torso on the pad and put one foot on the plate.",
   "Push the foot back and squeeze the glute without arching the back.",
   "Return slowly. Switch legs."
  ],
  "secondary": [
   "hamstrings"
  ],
  "level": null,
  "mechanic": "isolation"
 },
 "Cable hip abduction": {
  "steps": [
   "Stand side-on to the low pulley with the strap on the outer ankle.",
   "Raise the leg to the side without leaning.",
   "Return slowly. Switch legs."
  ],
  "secondary": [
   "glutes"
  ],
  "level": null,
  "mechanic": "isolation"
 },
 "Lateral lunge": {
  "steps": [
   "Stand and hold a dumbbell at the chest.",
   "Take a big step to the side and sit into that leg while the other stays straight.",
   "Push back to the centre. Switch sides."
  ],
  "secondary": [
   "glutes",
   "quads",
   "hamstrings"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Copenhagen plank": {
  "steps": [
   "Support yourself on one forearm with the top leg on the bench.",
   "Raise the hips until the body is in one line.",
   "Hold and squeeze the inner thigh. Log seconds instead of reps."
  ],
  "secondary": [
   "abs",
   "glutes"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Single leg calf raise": {
  "steps": [
   "Put the ball of one foot on a step and hold a dumbbell.",
   "Lower the heel as far as you can.",
   "Rise onto the toes and squeeze for a second. Switch legs."
  ],
  "secondary": [],
  "level": null,
  "mechanic": "isolation"
 },
 "Tibialis raise": {
  "steps": [
   "Lean the back on a wall with the feet one step in front and the legs straight.",
   "Pull the toes up towards the shins.",
   "Lower slowly without resting the toes."
  ],
  "secondary": [],
  "level": null,
  "mechanic": "isolation"
 },
 "Hanging knee raise": {
  "steps": [
   "Hang from the bar with the arms straight and the legs relaxed.",
   "Bring the knees to the chest and curl the pelvis.",
   "Lower slowly without swinging."
  ],
  "secondary": [
   "forearms"
  ],
  "level": null,
  "mechanic": "isolation"
 },
 "Captain chair knee raise": {
  "steps": [
   "Position your body on the vertical leg raise bench so that your forearms are resting on the pads next to the torso and holding on to the handles. Your arms will be bent at a 90 degree angle.",
   "The torso should be straight with the lower back pressed against the pad of the machine and the legs extended pointing towards the floor. This will be your starting position.",
   "Now as you breathe out, lift your legs up as you keep them extended. Continue this movement until your legs are roughly parallel to the floor and then hold the contraction for a second. Tip: Do not use any momentum or swinging as you perform this exercise.",
   "Slowly go back to the starting position as you breathe in.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Lying leg raise": {
  "steps": [
   "Lie on the back with the legs straight and the lower back pressed down.",
   "Raise the legs until they are vertical.",
   "Lower slowly without lifting the lower back."
  ],
  "secondary": [],
  "level": null,
  "mechanic": "isolation"
 },
 "Reverse crunch": {
  "steps": [
   "Lie down on the floor with your legs fully extended and arms to the side of your torso with the palms on the floor. Your arms should be stationary for the entire exercise.",
   "Move your legs up so that your thighs are perpendicular to the floor and feet are together and parallel to the floor. This is the starting position.",
   "While inhaling, move your legs towards the torso as you roll your pelvis backwards and you raise your hips off the floor. At the end of this movement your knees will be touching your chest.",
   "Hold the contraction for a second and move your legs back to the starting position while exhaling.",
   "Repeat for the recommended amount of repetitions."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Bicycle crunch": {
  "steps": [
   "Lie flat on the floor with your lower back pressed to the ground. For this exercise, you will need to put your hands beside your head. Be careful however to not strain with the neck as you perform it. Now lift your shoulders into the crunch position.",
   "Bring knees up to where they are perpendicular to the floor, with your lower legs parallel to the floor. This will be your starting position.",
   "Now simultaneously, slowly go through a cycle pedal motion kicking forward with the right leg and bringing in the knee of the left leg. Bring your right elbow close to your left knee by crunching to the side, as you breathe out.",
   "Go back to the initial position as you breathe in.",
   "Crunch to the opposite side as you cycle your legs and bring closer your left elbow to your right knee and exhale.",
   "Continue alternating in this manner until all of the recommended repetitions for each side have been completed."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Ab crunch machine": {
  "steps": [
   "Select a light resistance and sit down on the ab machine placing your feet under the pads provided and grabbing the top handles. Your arms should be bent at a 90 degree angle as you rest the triceps on the pads provided. This will be your starting position.",
   "At the same time, begin to lift the legs up as you crunch your upper torso. Breathe out as you perform this movement. Tip: Be sure to use a slow and controlled motion. Concentrate on using your abs to move the weight while relaxing your legs and feet.",
   "After a second pause, slowly return to the starting position as you breathe in.",
   "Repeat the movement for the prescribed amount of repetitions."
  ],
  "secondary": [],
  "level": "intermediate",
  "mechanic": "isolation"
 },
 "Decline sit-up": {
  "steps": [
   "Hook the legs on the decline bench and cross the hands on the chest.",
   "Curl up all the way to the knees.",
   "Lower slowly, one vertebra at a time."
  ],
  "secondary": [],
  "level": null,
  "mechanic": "compound"
 },
 "Russian twist": {
  "steps": [
   "Sit and lean back with a dumbbell in both hands in front of you.",
   "Rotate the torso to one side, then the other.",
   "Keep the back straight and the hips still."
  ],
  "secondary": [
   "lower_back"
  ],
  "level": null,
  "mechanic": "isolation"
 },
 "Torso rotation machine": {
  "steps": [
   "Sit with the hips locked and the arms on the pads.",
   "Rotate the torso without using momentum.",
   "Return slowly. Do both sides."
  ],
  "secondary": [],
  "level": null,
  "mechanic": "compound"
 },
 "Pallof press": {
  "steps": [
   "Connect a standard handle to a tower, and—if possible—position the cable to shoulder height. If not, a low pulley will suffice.",
   "With your side to the cable, grab the handle with both hands and step away from the tower. You should be approximately arm's length away from the pulley, with the tension of the weight on the cable.",
   "With your feet positioned hip-width apart and knees slightly bent, hold the cable to the middle of your chest. This will be your starting position.",
   "Press the cable away from your chest, fully extending both arms. You core should be tight and engaged.",
   "Hold the repetition for several seconds before returning to the starting position.",
   "At the conclusion of the set, repeat facing the other direction."
  ],
  "secondary": [
   "chest",
   "triceps"
  ],
  "level": "beginner",
  "mechanic": "isolation"
 },
 "Cable wood chop": {
  "steps": [
   "Connect a standard handle to a tower, and move the cable to the highest pulley position.",
   "With your side to the cable, grab the handle with one hand and step away from the tower. You should be approximately arm's length away from the pulley, with the tension of the weight on the cable. Your outstretched arm should be aligned with the cable.",
   "With your feet positioned shoulder width apart, reach upward with your other hand and grab the handle with both hands. Your arms should still be fully extended.",
   "In one motion, pull the handle down and across your body to your front knee while rotating your torso.",
   "Keep your back and arms straight and core tight while you pivot your back foot and bend your knees to get a full range of motion.",
   "Maintain your stance and straight arms. Return to the neutral position in a slow and controlled manner.",
   "Repeat to failure.",
   "Then, reposition and repeat the same series of movements on the opposite side."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Side plank": {
  "steps": [
   "Lie on one side, supported on the forearm, with the feet stacked.",
   "Raise the hips until the body is in one line.",
   "Hold without letting the hips drop. Log seconds instead of reps."
  ],
  "secondary": [],
  "level": null,
  "mechanic": "compound"
 },
 "Dead bug": {
  "steps": [
   "Begin lying on your back with your hands extended above you toward the ceiling.",
   "Bring your feet, knees, and hips up to 90 degrees.",
   "Exhale hard to bring your ribcage down and flatten your back onto the floor, rotating your pelvis up and squeezing your glutes. Hold this position throughout the movement. This will be your starting position.",
   "Initiate the exercise by extending one leg, straightening the knee and hip to bring the leg just above the ground.",
   "Maintain the position of your lumbar and pelvis as you perform the movement, as your back is going to want to arch.",
   "Stay tight and return the working leg to the starting position.",
   "Repeat on the opposite side, alternating until the set is complete."
  ],
  "secondary": [],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Mountain climber": {
  "steps": [
   "Begin in a pushup position, with your weight supported by your hands and toes. Flexing the knee and hip, bring one leg until the knee is approximately under the hip. This will be your starting position.",
   "Explosively reverse the positions of your legs, extending the bent leg until the leg is straight and supported by the toe, and bringing the other foot up with the hip and knee flexed. Repeat in an alternating fashion for 20-30 seconds."
  ],
  "secondary": [
   "quads",
   "chest",
   "hamstrings"
  ],
  "level": "beginner",
  "mechanic": "compound"
 },
 "Stationary bike": {
  "steps": [
   "Set the saddle at hip height: the leg is almost straight at the bottom.",
   "Pedal at a steady pace with the back straight.",
   "Log minutes instead of reps."
  ],
  "secondary": [
   "calves",
   "glutes",
   "hamstrings"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Rowing machine": {
  "steps": [
   "Strap the feet in, keep the back straight and hold the handle in front of you.",
   "Push with the legs, then lean back and pull to the stomach.",
   "Return in the reverse order. Log minutes instead of reps."
  ],
  "secondary": [
   "quads",
   "lats",
   "hamstrings",
   "glutes",
   "biceps",
   "lower_back"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Elliptical": {
  "steps": [
   "Keep the feet flat on the pedals and the torso upright.",
   "Push and pull the handles in time with the legs.",
   "Keep a steady pace. Log minutes instead of reps."
  ],
  "secondary": [
   "calves",
   "glutes",
   "hamstrings"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Stair climber": {
  "steps": [
   "Stand on the steps with the hands resting lightly on the rails.",
   "Climb at a steady pace and push through the heels.",
   "Keep the torso upright. Log minutes instead of reps."
  ],
  "secondary": [
   "quads",
   "calves",
   "hamstrings"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Jump rope": {
  "steps": [
   "Keep the elbows close to the body and the handles at hip height.",
   "Jump just high enough, on the balls of the feet, and turn the wrists.",
   "Log minutes instead of reps."
  ],
  "secondary": [
   "quads",
   "hamstrings"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Wide grip bench press": {
  "steps": [
   "Lie on the bench and take the bar wider than usual, wrists straight.",
   "Lower it to the middle of the chest, elbows slightly tucked.",
   "Press up without letting the shoulders leave the bench."
  ],
  "secondary": [
   "front_delts",
   "triceps"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Reverse grip bench press": {
  "steps": [
   "Take the bar with the palms facing you, thumbs around it, and ask for a spotter.",
   "Lower it to the bottom of the chest, elbows close to the body.",
   "Press up and slightly back over the shoulders."
  ],
  "secondary": [
   "triceps",
   "front_delts"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Neutral grip dumbbell press": {
  "steps": [
   "Lie down with the dumbbells above the chest, palms facing each other.",
   "Lower them beside the chest, elbows close to the body.",
   "Press up without knocking the dumbbells together."
  ],
  "secondary": [
   "triceps",
   "front_delts"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Decline dumbbell fly": {
  "steps": [
   "Lock the legs on a decline bench, dumbbells above the chest, palms facing each other.",
   "Open the arms in a wide arc until the chest is stretched.",
   "Come back along the same path and squeeze the lower chest."
  ],
  "secondary": [
   "front_delts"
  ],
  "level": null,
  "mechanic": "isolation"
 },
 "Cable chest press": {
  "steps": [
   "Set the pulleys at chest height and step forward with a handle in each hand.",
   "Press both hands forward until the arms are almost straight.",
   "Return slowly until the chest is stretched."
  ],
  "secondary": [
   "front_delts",
   "triceps"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Incline cable press": {
  "steps": [
   "Put an incline bench between two low pulleys and take the handles.",
   "Press up above the upper chest, hands coming together.",
   "Lower slowly until the elbows are level with the bench."
  ],
  "secondary": [
   "front_delts",
   "triceps"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Lying chest press machine": {
  "steps": [
   "Lie down so the handles line up with the middle of the chest.",
   "Press up without locking the elbows hard.",
   "Lower slowly without resting the weight."
  ],
  "secondary": [
   "front_delts",
   "triceps"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Yates row": {
  "steps": [
   "Stand with the torso only slightly bent and the palms facing forward.",
   "Pull the bar to the lower stomach, elbows close to the body.",
   "Lower under control without moving the torso."
  ],
  "secondary": [
   "upper_back",
   "biceps",
   "traps"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Meadows row": {
  "steps": [
   "Stand beside the end of a landmine bar, one forearm on the front thigh.",
   "Pull the end of the bar with an overhand grip, elbow going out and back.",
   "Lower until the back is stretched, then change sides."
  ],
  "secondary": [
   "rear_delts",
   "lats",
   "traps"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Barbell pullover": {
  "steps": [
   "Lie on a bench with the bar above the chest, elbows slightly bent.",
   "Lower the bar behind the head until the lats are stretched.",
   "Bring it back above the chest without arching the back."
  ],
  "secondary": [
   "chest",
   "triceps"
  ],
  "level": null,
  "mechanic": "isolation"
 },
 "Rope pullover": {
  "steps": [
   "Face the high pulley, rope in both hands, hips slightly back.",
   "With the arms almost straight, bring the rope down to the thighs.",
   "Let it rise slowly until the lats are stretched."
  ],
  "secondary": [
   "triceps",
   "chest",
   "rear_delts"
  ],
  "level": null,
  "mechanic": "isolation"
 },
 "Wide grip pull-up": {
  "steps": [
   "Hang from the bar with the hands well outside the shoulders.",
   "Pull the chest towards the bar, elbows going down.",
   "Lower slowly until the arms are straight."
  ],
  "secondary": [
   "upper_back",
   "biceps",
   "rear_delts"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Muscle-up": {
  "steps": [
   "Hang from the bar, body tight.",
   "Pull hard and high, then roll the chest over the bar.",
   "Push to straight arms, then come down under control."
  ],
  "secondary": [
   "triceps",
   "chest",
   "upper_back"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Lat pulldown machine": {
  "steps": [
   "Set the pad to hold the thighs and take the handles.",
   "Pull the elbows down to the ribs, chest up.",
   "Return slowly until the arms are straight."
  ],
  "secondary": [
   "upper_back",
   "biceps",
   "rear_delts"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Single arm high row machine": {
  "steps": [
   "Sit with the chest on the pad and take one handle above you.",
   "Pull the elbow down and back towards the hip.",
   "Return slowly until the lat is stretched, then change sides."
  ],
  "secondary": [
   "upper_back",
   "rear_delts",
   "biceps"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Single arm row machine": {
  "steps": [
   "Put the chest on the pad and take one handle, arm straight.",
   "Pull the elbow back and squeeze the shoulder blade.",
   "Return slowly without turning the torso, then change sides."
  ],
  "secondary": [
   "lats",
   "rear_delts",
   "biceps"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Deficit deadlift": {
  "steps": [
   "Stand on a low platform, bar over the middle of the feet.",
   "Go lower than usual to take the bar, back flat.",
   "Push the floor away until you stand, then lower under control."
  ],
  "secondary": [
   "hamstrings",
   "lower_back",
   "quads"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Superman": {
  "steps": [
   "Lie face down with the arms stretched in front of you.",
   "Raise the arms, chest and legs together.",
   "Hold for a second, then lower slowly."
  ],
  "secondary": [
   "glutes",
   "upper_back",
   "hamstrings"
  ],
  "level": null,
  "mechanic": "isolation"
 },
 "Z press": {
  "steps": [
   "Sit on the floor with the legs straight and the bar on the shoulders.",
   "Press overhead without leaning back.",
   "Lower to the collarbones, abs tight."
  ],
  "secondary": [
   "side_delts",
   "triceps",
   "traps"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Seated barbell shoulder press": {
  "steps": [
   "Sit with the back on the pad and the bar at chin height.",
   "Press overhead until the arms are almost straight.",
   "Lower to the chin under control."
  ],
  "secondary": [
   "side_delts",
   "triceps",
   "traps"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Behind the neck press": {
  "steps": [
   "Use a light bar, held wide, behind the head.",
   "Press overhead in a straight line.",
   "Lower to ear height only, and stop if a shoulder pinches."
  ],
  "secondary": [
   "side_delts",
   "triceps",
   "traps"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Bradford press": {
  "steps": [
   "Start with a light bar in front of the shoulders.",
   "Press just high enough to pass over the head and lower it behind.",
   "Go back to the front the same way. That is one rep."
  ],
  "secondary": [
   "side_delts",
   "triceps",
   "traps"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Single arm dumbbell shoulder press": {
  "steps": [
   "Hold one dumbbell at shoulder height, abs tight.",
   "Press overhead without leaning to the side.",
   "Lower slowly to the shoulder, then change sides."
  ],
  "secondary": [
   "side_delts",
   "triceps",
   "traps"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Plate loaded shoulder press": {
  "steps": [
   "Set the seat so the handles are at shoulder height.",
   "Press up with the back on the pad.",
   "Lower slowly to shoulder height."
  ],
  "secondary": [
   "side_delts",
   "triceps",
   "traps"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Cuban press": {
  "steps": [
   "Use a light bar and raise the elbows to shoulder height.",
   "Turn the forearms up without lowering the elbows, then press overhead.",
   "Come back down through the same steps."
  ],
  "secondary": [
   "side_delts",
   "rear_delts",
   "triceps"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Leaning dumbbell lateral raise": {
  "steps": [
   "Hold a post with one hand and lean away from it.",
   "Raise the dumbbell to the side up to shoulder height.",
   "Lower slowly, then change sides."
  ],
  "secondary": [
   "front_delts",
   "traps"
  ],
  "level": null,
  "mechanic": "isolation"
 },
 "Incline lateral raise": {
  "steps": [
   "Lie on your side on an incline bench, dumbbell in the top hand.",
   "Raise the arm to shoulder height, elbow slightly bent.",
   "Lower slowly, then change sides."
  ],
  "secondary": [
   "front_delts",
   "traps"
  ],
  "level": null,
  "mechanic": "isolation"
 },
 "EZ bar upright row": {
  "steps": [
   "Hold the bar in front of the thighs, hands at shoulder width.",
   "Pull it up along the body, elbows leading, to chest height.",
   "Lower slowly without swinging."
  ],
  "secondary": [
   "traps",
   "front_delts",
   "biceps"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Rear delt row": {
  "steps": [
   "Bend forward with a flat back and a wide grip on the bar.",
   "Pull the bar to the upper chest, elbows wide.",
   "Lower slowly until the arms are straight."
  ],
  "secondary": [
   "upper_back",
   "traps",
   "biceps"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Cable rear delt row": {
  "steps": [
   "Take one handle in front of the pulley, arm straight.",
   "Pull the elbow out and back at shoulder height.",
   "Return slowly without turning the torso, then change sides."
  ],
  "secondary": [
   "upper_back",
   "traps",
   "biceps"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Kneeling face pull": {
  "steps": [
   "Kneel in front of the high pulley, rope in both hands.",
   "Pull the rope towards the face, elbows high and wide.",
   "Return slowly until the arms are straight."
  ],
  "secondary": [
   "upper_back",
   "traps",
   "biceps"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Seated dumbbell shrug": {
  "steps": [
   "Sit on a bench, dumbbells hanging beside you.",
   "Raise the shoulders towards the ears without bending the arms.",
   "Hold for a second, then lower slowly."
  ],
  "secondary": [
   "upper_back",
   "forearms"
  ],
  "level": null,
  "mechanic": "isolation"
 },
 "Behind the back shrug": {
  "steps": [
   "Hold the bar behind the thighs, arms straight.",
   "Raise the shoulders up and back.",
   "Lower slowly until the traps are stretched."
  ],
  "secondary": [
   "upper_back",
   "rear_delts"
  ],
  "level": null,
  "mechanic": "isolation"
 },
 "Drag curl": {
  "steps": [
   "Hold the bar against the thighs, palms forward.",
   "Slide it up along the body, elbows going back.",
   "Lower slowly, the bar still close to the body."
  ],
  "secondary": [
   "forearms"
  ],
  "level": null,
  "mechanic": "isolation"
 },
 "Cross body hammer curl": {
  "steps": [
   "Stand with a dumbbell in each hand, palms facing the body.",
   "Curl one dumbbell towards the opposite shoulder.",
   "Lower slowly, then do the other arm."
  ],
  "secondary": [
   "forearms"
  ],
  "level": null,
  "mechanic": "isolation"
 },
 "Incline hammer curl": {
  "steps": [
   "Sit back on an incline bench, arms hanging, palms facing each other.",
   "Curl the dumbbells without moving the elbows forward.",
   "Lower slowly until the arms are straight."
  ],
  "secondary": [
   "forearms"
  ],
  "level": null,
  "mechanic": "isolation"
 },
 "Hammer preacher curl": {
  "steps": [
   "Rest the upper arm on the pad, thumb pointing up.",
   "Curl the dumbbell towards the shoulder.",
   "Lower slowly without snapping the elbow straight."
  ],
  "secondary": [
   "forearms"
  ],
  "level": null,
  "mechanic": "isolation"
 },
 "JM press": {
  "steps": [
   "Lie on a bench and hold the bar at shoulder width above the upper chest.",
   "Bend the elbows and lower the bar towards the throat, forearms folding back.",
   "Press up with the triceps."
  ],
  "secondary": [
   "chest",
   "front_delts"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Tate press": {
  "steps": [
   "Lie down with the dumbbells above the chest, palms towards the feet.",
   "Bend the elbows outwards and lower the dumbbells to the chest.",
   "Straighten the arms without moving the elbows."
  ],
  "secondary": [
   "chest"
  ],
  "level": null,
  "mechanic": "isolation"
 },
 "Floor press": {
  "steps": [
   "Lie on the floor under the bar, hands at shoulder width.",
   "Lower it until the upper arms touch the floor.",
   "Pause for a moment, then press."
  ],
  "secondary": [
   "chest",
   "front_delts"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Single arm overhead cable extension": {
  "steps": [
   "Turn your back to the pulley, one handle behind the head.",
   "Straighten the arm without moving the elbow.",
   "Return slowly to the stretch, then change sides."
  ],
  "secondary": [],
  "level": null,
  "mechanic": "isolation"
 },
 "Dumbbell wrist curl": {
  "steps": [
   "Rest the forearms on the thighs or a bench, palms up.",
   "Curl the wrists as high as you can.",
   "Lower slowly and let the dumbbells roll to the fingers."
  ],
  "secondary": [],
  "level": null,
  "mechanic": "isolation"
 },
 "Plate pinch": {
  "steps": [
   "Pinch the plates between the thumb and the fingers.",
   "Stand tall with the arms along the body.",
   "Hold as long as you can. Log the seconds instead of the reps."
  ],
  "secondary": [
   "traps"
  ],
  "level": null,
  "mechanic": "isolation"
 },
 "Zercher squat": {
  "steps": [
   "Hold the bar in the crook of the elbows, hands together.",
   "Go down between the knees, torso upright.",
   "Push through the whole foot to stand up."
  ],
  "secondary": [
   "glutes",
   "abs",
   "upper_back"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Box squat": {
  "steps": [
   "Put a box behind you and the bar on the upper back.",
   "Sit back onto the box without dropping.",
   "Stay tight, then stand up without rocking."
  ],
  "secondary": [
   "quads",
   "hamstrings",
   "adductors"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Smith machine front squat": {
  "steps": [
   "Put the bar on the front of the shoulders, elbows high.",
   "Go down with the torso upright, knees over the toes.",
   "Push up without letting the elbows drop."
  ],
  "secondary": [
   "glutes",
   "adductors",
   "abs"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Barbell Bulgarian split squat": {
  "steps": [
   "Bar on the upper back, rear foot on a bench.",
   "Go straight down until the front thigh is parallel to the floor.",
   "Push through the front foot, then change legs."
  ],
  "secondary": [
   "glutes",
   "hamstrings",
   "adductors"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Barbell reverse lunge": {
  "steps": [
   "Stand with the bar on the upper back.",
   "Step back and lower the rear knee close to the floor.",
   "Push through the front foot to come back."
  ],
  "secondary": [
   "glutes",
   "hamstrings",
   "adductors"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Barbell walking lunge": {
  "steps": [
   "Stand with the bar on the upper back, abs tight.",
   "Take a long step and lower the rear knee close to the floor.",
   "Push through the front foot and step straight into the next one."
  ],
  "secondary": [
   "glutes",
   "hamstrings",
   "adductors"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Pistol squat": {
  "steps": [
   "Stand on one leg, the other straight in front of you.",
   "Go down as low as you can, heel on the floor.",
   "Stand up without swinging, then change legs."
  ],
  "secondary": [
   "glutes",
   "adductors"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Reverse hack squat": {
  "steps": [
   "Face the machine, shoulders under the pads, feet in the middle.",
   "Go down by pushing the hips back, back flat.",
   "Push through the heels to stand up."
  ],
  "secondary": [
   "quads",
   "hamstrings"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Cable leg curl": {
  "steps": [
   "Lie face down with the cable attached to one ankle.",
   "Bend the knee and bring the heel towards the glutes.",
   "Return slowly, then change legs."
  ],
  "secondary": [
   "calves",
   "glutes"
  ],
  "level": null,
  "mechanic": "isolation"
 },
 "Stiff leg deadlift": {
  "steps": [
   "Stand with the bar in front of the thighs, legs almost straight.",
   "Bend at the hips and lower the bar along the legs, back flat.",
   "Stand up by pushing the hips forward."
  ],
  "secondary": [
   "glutes",
   "lower_back",
   "adductors"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Dumbbell sumo squat": {
  "steps": [
   "Stand wide, toes out, a dumbbell held between the legs.",
   "Go straight down, knees over the toes.",
   "Push up and squeeze the inner thighs."
  ],
  "secondary": [
   "glutes",
   "quads",
   "hamstrings"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Curtsy lunge": {
  "steps": [
   "Hold a dumbbell against the chest.",
   "Step one foot back and across behind the other, then go down.",
   "Push through the front foot to come back, then change sides."
  ],
  "secondary": [
   "quads",
   "abductors",
   "adductors"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Reverse hyperextension": {
  "steps": [
   "Lie face down with the hips at the edge of the pad, legs hanging.",
   "Raise the legs in line with the body.",
   "Lower slowly without swinging."
  ],
  "secondary": [
   "hamstrings",
   "lower_back"
  ],
  "level": null,
  "mechanic": "isolation"
 },
 "Sit-up": {
  "steps": [
   "Lie on your back, knees bent, feet on the floor.",
   "Roll the torso up to the knees.",
   "Lower slowly, one vertebra at a time."
  ],
  "secondary": [],
  "level": null,
  "mechanic": "compound"
 },
 "V-up": {
  "steps": [
   "Lie on your back, arms and legs stretched.",
   "Raise the legs and torso together and touch the feet.",
   "Lower slowly without resting the legs on the floor."
  ],
  "secondary": [],
  "level": null,
  "mechanic": "compound"
 },
 "Decline crunch": {
  "steps": [
   "Lock the feet on a decline bench.",
   "Roll the shoulders up towards the knees, lower back on the bench.",
   "Lower slowly without relaxing the abs."
  ],
  "secondary": [],
  "level": null,
  "mechanic": "isolation"
 },
 "Toes to bar": {
  "steps": [
   "Hang from the bar, shoulders active.",
   "Bring the feet up to the bar by rolling the pelvis.",
   "Lower slowly without swinging."
  ],
  "secondary": [
   "lats",
   "forearms"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Dumbbell side bend": {
  "steps": [
   "Stand tall with a dumbbell in one hand.",
   "Bend to that side without turning the torso.",
   "Come back up with the opposite obliques, then change sides."
  ],
  "secondary": [
   "lower_back"
  ],
  "level": null,
  "mechanic": "isolation"
 },
 "Cable side bend": {
  "steps": [
   "Stand side-on to the low pulley, handle in the near hand.",
   "Bend towards the pulley without turning the torso.",
   "Stand up tall with the opposite obliques, then change sides."
  ],
  "secondary": [
   "lower_back"
  ],
  "level": null,
  "mechanic": "isolation"
 },
 "Assault bike": {
  "steps": [
   "Set the saddle at hip height.",
   "Pedal and push the handles at the same time.",
   "The harder you go, the harder it gets. Log the minutes instead of the reps."
  ],
  "secondary": [
   "glutes",
   "hamstrings",
   "chest"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Ski erg": {
  "steps": [
   "Stand facing the machine, a handle in each hand, arms high.",
   "Pull down by bending the hips and driving the hands past the thighs.",
   "Stand back up with the arms high. Log the minutes instead of the reps."
  ],
  "secondary": [
   "triceps",
   "abs",
   "hamstrings"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Sled push": {
  "steps": [
   "Load the sled and hold the posts, arms strong.",
   "Lean forward with a flat back and push with short steps.",
   "Keep the hips low. Log the metres instead of the reps."
  ],
  "secondary": [
   "glutes",
   "calves",
   "hamstrings"
  ],
  "level": null,
  "mechanic": "compound"
 },
 "Incline treadmill walk": {
  "steps": [
   "Set the slope first, then a walking speed.",
   "Walk tall without holding the rails.",
   "Log the minutes instead of the reps."
  ],
  "secondary": [
   "quads",
   "hamstrings",
   "calves"
  ],
  "level": null,
  "mechanic": "compound"
 }
};
