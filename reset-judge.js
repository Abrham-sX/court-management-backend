const { User } = require('./models');

async function ensureJudge() {
  try {
    const judge = await User.findOne({ where: { role: 'judge' } });
    
    if (judge) {
      console.log('Judge account found. Updating password...');
      // Direct update to trigger hooks
      judge.password = 'password123';
      judge.status = 'active'; // ensure it's active
      await judge.save();
      console.log(`\n=== JUDGE CREDENTIALS ===`);
      console.log(`Username: ${judge.username}`);
      console.log(`Email: ${judge.email}`);
      console.log(`Password: password123`);
      console.log(`=========================\n`);
    } else {
      console.log('No judge account found. Creating one...');
      const newJudge = await User.create({
        full_name: 'Honorable Judge',
        email: 'judge@court.local',
        username: 'judge1',
        password: 'password123',
        role: 'judge',
        status: 'active'
      });
      console.log(`\n=== NEW JUDGE CREDENTIALS ===`);
      console.log(`Username: ${newJudge.username}`);
      console.log(`Email: ${newJudge.email}`);
      console.log(`Password: password123`);
      console.log(`=============================\n`);
    }
    process.exit(0);
  } catch (err) {
    console.error('Error:', err);
    process.exit(1);
  }
}

ensureJudge();
