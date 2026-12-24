/* The off switch of «the app without internet» (sw.js, offline.js). With `true` every phone gives up the files and answers
   it keeps, at its next start with internet, and the app asks the site and the bot for everything again, as before.
   Finished exercises that still wait to be sent are never touched by it. One push is enough, there and back. */
self.DEUS_OFFLINE_OFF = false;
