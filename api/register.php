<?php
/* BUILD/BREAK '27 — receives the application form (POST /register).
   Every field is validated again here, because browser checks can be
   bypassed. If all is well the data is shown back as a formatted entry
   pass. Nothing is written to disk or to a database. */

header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {        // opened directly: go to the form
    header('Location: /', true, 303);
    exit;
}

/* ---------- helpers ---------- */
function field(string $key): string {                // one trimmed text value
    $v = $_POST[$key] ?? '';
    return is_string($v) ? trim($v) : '';
}
function e(string $s): string {                       // escape for HTML output
    return htmlspecialchars($s, ENT_QUOTES | ENT_HTML5, 'UTF-8');
}

/* ---------- read the submission ---------- */
$d = [
    'name'      => preg_replace('/\s+/', ' ', field('name')),
    'email'     => field('email'),
    'phone'     => preg_replace('/\D/', '', field('phone')),
    'dob'       => field('dob'),
    'gender'    => field('gender'),
    'college'   => preg_replace('/\s+/', ' ', field('college')),
    'usn'       => strtoupper(field('usn')),
    'branch'    => field('branch'),
    'semester'  => field('semester'),
    'mode'      => field('mode'),
    'team_name' => field('team_name'),
    'team_size' => field('team_size'),
    'track'     => field('track'),
    'tshirt'    => field('tshirt'),
    'food'      => field('food'),
    'statement' => field('statement'),
];
$allSkills = ['Frontend', 'Backend', 'Mobile', 'Cloud', 'Security', 'UI/UX', 'ML/AI', 'DevOps'];
$posted    = is_array($_POST['skills'] ?? null) ? array_filter($_POST['skills'], 'is_string') : [];
$skills    = array_values(array_intersect($allSkills, $posted));

/* ---------- validate ---------- */
$errors = [];
$choices = [                                          // fixed lists: anything else is rejected
    'gender'   => ['Gender', ['Female', 'Male', 'Non-binary', 'Prefer not to say']],
    'branch'   => ['Branch', ['CSE', 'ISE', 'AI & ML', 'ECE', 'EEE', 'Mechanical', 'Civil', 'Other']],
    'semester' => ['Semester', ['1', '2', '3', '4', '5', '6', '7', '8']],
    'mode'     => ['Participation', ['Solo', 'Team']],
    'track'    => ['Track', ['Build', 'Break', 'Defend']],
    'tshirt'   => ['T-shirt size', ['XS', 'S', 'M', 'L', 'XL', 'XXL']],
    'food'     => ['Food preference', ['Veg', 'Non-veg', 'Vegan']],
];

if (!preg_match("/^[A-Za-z][A-Za-z .'-]{2,59}$/", $d['name']))
    $errors[] = 'Full name must be 3–60 characters, letters only.';
if (!filter_var($d['email'], FILTER_VALIDATE_EMAIL) || strlen($d['email']) > 80)
    $errors[] = 'E-mail address is not valid.';
if (!preg_match('/^[6-9]\d{9}$/', $d['phone']))
    $errors[] = 'Mobile number must be 10 digits and start with 6, 7, 8 or 9.';

$dob = DateTime::createFromFormat('!Y-m-d', $d['dob']);
$age = $dob ? (int) $dob->diff(new DateTime('2027-02-13'))->format('%r%y') : -1;
if (!$dob || $dob->format('Y-m-d') !== $d['dob'] || $age < 16 || $age > 37)
    $errors[] = 'Date of birth: you must be at least 16 on the event day.';

if (mb_strlen($d['college']) < 3 || mb_strlen($d['college']) > 90)
    $errors[] = 'College name must be 3–90 characters.';
if (!preg_match('/^[1-4][A-Z]{2}\d{2}[A-Z]{2}\d{3}$/', $d['usn']))
    $errors[] = 'USN must look like 1AB24CS001.';

foreach ($choices as $key => [$label, $values]) {
    if (!in_array($d[$key], $values, true)) $errors[] = "$label: please choose one of the options.";
}
if ($d['mode'] === 'Team') {
    if (mb_strlen($d['team_name']) < 2 || mb_strlen($d['team_name']) > 40)
        $errors[] = 'Team name must be 2–40 characters.';
    if (!in_array($d['team_size'], ['2', '3', '4'], true))
        $errors[] = 'Team size must be 2, 3 or 4.';
} else {
    $d['team_name'] = $d['team_size'] = '';
}
if (count($skills) === 0)
    $errors[] = 'Pick at least one skill.';
if (mb_strlen($d['statement']) < 30 || mb_strlen($d['statement']) > 400)
    $errors[] = 'Statement must be 30–400 characters.';
if (field('consent') !== 'yes')
    $errors[] = 'You must accept the code of conduct.';
/* ---------- page shell ---------- */
function page(string $title, string $body): void {
    echo '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">'
       . '<meta name="viewport" content="width=device-width, initial-scale=1">'
       . '<title>' . e($title) . '</title>'
       . '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anton&amp;family=Inter+Tight:wght@400..700&amp;family=JetBrains+Mono:wght@400;500&amp;display=swap">'
       . '<link rel="stylesheet" href="/css/style.css"></head>'
       . '<body>' . $body . '</body></html>';
}

/* ---------- errors: list them and send the user back ---------- */
if ($errors) {
    http_response_code(422);
    $items = implode('', array_map(fn($m) => '<li>' . e($m) . '</li>', $errors));
    page('Please fix your application', '
      <div class="result">
        <section class="errors">
          <h1>Not yet</h1>
          <p>The server found ' . count($errors) . ' problem' . (count($errors) > 1 ? 's' : '') . ' with your application:</p>
          <ol>' . $items . '</ol>
          <button class="btn" type="button" onclick="history.back()">&larr; Back to the form</button>
        </section>
      </div>');
    exit;
}

/* ---------- success: build the entry pass ---------- */
$now   = new DateTime('now', new DateTimeZone('Asia/Kolkata'));
$hash  = hash('sha256', $d['email'] . '|' . $d['usn'] . '|' . $now->format('U.u'));
$regId = 'BB27-' . strtoupper(substr($hash, 0, 4) . '-' . substr($hash, 4, 4));

/* a decorative barcode whose bar widths come from the hash */
$x = 0; $bars = '';
foreach (str_split(substr($hash, 8, 44)) as $ch) {
    $n = hexdec($ch);
    $w = 1 + $n % 3;
    $bars .= '<rect x="' . $x . '" width="' . $w . '" height="74"/>';
    $x += $w + 1 + intdiv($n, 8);
}
$barcode = '<svg class="barcode" viewBox="0 0 ' . $x . ' 74" preserveAspectRatio="none" aria-hidden="true">' . $bars . '</svg>';

$entry = $d['mode'] === 'Team'
    ? 'Team “' . e($d['team_name']) . '” of ' . e($d['team_size'])
    : 'Solo';
$details = [
    'E-mail'        => e($d['email']),
    'Mobile'        => '+91 ' . substr($d['phone'], 0, 5) . ' ' . substr($d['phone'], 5),
    'Date of birth' => $dob->format('d M Y') . ' · age ' . $age,
    'Gender'        => e($d['gender']),
    'Branch'        => e($d['branch']),
    'Semester'      => e($d['semester']),
    'Entry'         => $entry,
    'T-shirt'       => e($d['tshirt']),
    'Food'          => e($d['food']),
];
$detailHtml = '';
foreach ($details as $label => $value) $detailHtml .= "<div><dt>$label</dt><dd>$value</dd></div>";
$skillHtml = implode('', array_map(fn($s) => '<li>' . e($s) . '</li>', $skills));

page("Entry pass — {$d['name']}", '
  <div class="result">
    <div class="result__top">
      <span>Application received · <b>BUILD/BREAK \'27</b></span>
      <div class="actions">
        <button class="btn btn--solid" type="button" onclick="window.print()">Print pass</button>
        <a class="btn" href="/">New application</a>
      </div>
    </div>

    <article class="pass pass--' . strtolower($d['track']) . '">
      <div class="pass__main">
        <div class="pass__kicker"><span>Entry pass · 13–14 Feb 2027</span><span>Submitted ' . $now->format('d M Y, H:i') . ' IST</span></div>
        <h1 class="pass__name">' . e($d['name']) . '</h1>
        <p class="pass__sub">' . e($d['usn']) . ' · ' . e($d['college']) . '</p>
        <span class="pass__track">' . e($d['track']) . ' track</span>
        <dl class="details">' . $detailHtml . '</dl>
        <ul class="tags" aria-label="Skills">' . $skillHtml . '</ul>
        <blockquote class="quote">' . nl2br(e($d['statement'])) . '<footer>Statement of intent</footer></blockquote>
      </div>
      <aside class="pass__stub">
        <span class="stub__label">Registration ID</span>
        <span class="stub__id">' . $regId . '</span>
        ' . $barcode . '
        <p class="stub__small">Gate opens 08:30<br>Bring your college ID<br>Bengaluru</p>
        <span class="stub__admit">Admit one</span>
      </aside>
    </article>

    <p class="result__note">Generated by PHP ' . PHP_MAJOR_VERSION . '.' . PHP_MINOR_VERSION . ' from the data you submitted. This is a demonstration for a fictional event: nothing was stored.</p>
  </div>');
