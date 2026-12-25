/* BUILD/BREAK '27 — client-side behaviour with jQuery.
   The same rules are checked again in PHP (api/register.php), because
   anything checked only in the browser can be bypassed. */
$(function () {
  var $form = $('#apply');
  var EVENT_DAY = new Date('2027-02-13');

  /* One rule per field: return an error message, or '' if the value is fine */
  var rules = {
    name: function (v) {
      return /^[A-Za-z][A-Za-z .'-]{2,59}$/.test(v) ? '' : 'Enter your full name (letters only, at least 3).';
    },
    email: function (v) {
      return /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(v) ? '' : 'Enter a valid e-mail address.';
    },
    phone: function (v) {
      return /^[6-9]\d{9}$/.test(v) ? '' : 'Enter a 10-digit Indian mobile number.';
    },
    dob: function (v) {
      if (!v) return 'Enter your date of birth.';
      var age = (EVENT_DAY - new Date(v)) / (365.25 * 864e5);
      return age >= 16 && age <= 37 ? '' : 'You must be 16 or older on the event day.';
    },
    gender: required('Choose an option.'),
    college: function (v) { return v.length >= 3 ? '' : 'Enter your college name.'; },
    usn: function (v) {
      return /^[1-4][A-Z]{2}\d{2}[A-Z]{2}\d{3}$/.test(v.toUpperCase()) ? '' : 'USN looks like 1AB24CS001.';
    },
    branch: required('Choose your branch.'),
    semester: required('Choose your semester.'),
    team_name: function (v) {
      return !isTeam() || v.length >= 2 ? '' : 'Give your team a name.';
    },
    team_size: function (v) { return !isTeam() || v ? '' : 'Choose the team size.'; },
    tshirt: required('Choose a size.'),
    statement: function (v) {
      return v.length >= 30 ? '' : 'Write at least 30 characters (' + v.length + ' so far).';
    }
  };
  function required(msg) { return function (v) { return v ? '' : msg; }; }
  function isTeam() { return $('input[name=mode]:checked').val() === 'Team'; }

  /* Check one text/select field and show or clear its message */
  function checkField($input) {
    var rule = rules[$input.attr('name')];
    if (!rule) return true;
    var error = rule($.trim($input.val()));
    var $field = $input.closest('.field');
    $field.toggleClass('has-error', !!error).find('.error-msg').remove();
    if (error) $field.append($('<span class="error-msg">').text(error));
    return !error;
  }

  /* Radio groups and checkbox groups are checked as a whole */
  var groups = {
    track: function () { return $('input[name=track]:checked').length > 0; },
    'skills[]': function () { return $('input[name="skills[]"]:checked').length > 0; },
    food: function () { return $('input[name=food]:checked').length > 0; },
    consent: function () { return $('input[name=consent]').is(':checked'); }
  };
  var groupBox = { track: '.tracks', 'skills[]': '.chips', food: '.toggle--small', consent: '.check' };
  function checkGroup(name) {
    var ok = groups[name]();
    $(groupBox[name]).toggleClass('group-error', !ok);
    return ok;
  }

  /* Progress: a section is done when every rule inside it passes (silently) */
  function sectionDone($fs) {
    var done = true;
    $fs.find('input, select, textarea').each(function () {
      var name = $(this).attr('name');
      if (rules[name] && rules[name]($.trim($(this).val()))) done = false;
      if (groups[name] && !groups[name]()) done = false;
    });
    return done;
  }
  function updateProgress() {
    var count = 0;
    $form.find('fieldset').each(function () {
      var done = sectionDone($(this));
      $(this).toggleClass('is-done', done);
      $('.progress li[data-step=' + $(this).data('step') + ']').toggleClass('is-done', done);
      if (done) count++;
    });
    $('#pct').text(count * 20);
  }

  /* The note under the button counts what is still wrong, and hides at zero */
  function updateNote() {
    var count = $('.has-error, .group-error').length;
    $('.form-note').text(count + ' item' + (count > 1 ? 's need' : ' needs') + ' attention before you can submit.')
      .attr('hidden', count === 0);
    return count;
  }

  /* Validate on blur, then live once the user has seen an error */
  $form.on('blur', 'input, select, textarea', function () {
    if (rules[this.name]) checkField($(this));
    updateProgress();
  });
  $form.on('input change', 'input, select, textarea', function () {
    if ($(this).closest('.field').hasClass('has-error')) checkField($(this));
    if (groups[this.name]) checkGroup(this.name);
    updateProgress();
    if (!$('.form-note').is('[hidden]')) updateNote();
  });

  /* Only digits in the phone field; USN in capitals */
  $('input[name=phone]').on('input', function () { this.value = this.value.replace(/\D/g, '').slice(0, 10); });
  $('input[name=usn]').on('input', function () { this.value = this.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });

  /* Show team fields only for team entries */
  $('input[name=mode]').on('change', function () {
    var $team = $('.team');
    if (isTeam()) { $team.hide().removeAttr('hidden').slideDown(200); }
    else { $team.slideUp(200, function () { $team.attr('hidden', true); }); $team.find('.field').removeClass('has-error').find('.error-msg').remove(); }
  });

  /* Live character counter for the statement */
  $('textarea[name=statement]').on('input', function () {
    var n = $(this).val().length;
    $('#count').text(n);
    $('.counter').toggleClass('is-ok', $.trim($(this).val()).length >= 30);
  });

  /* On submit: check everything, then let the browser post to PHP */
  $form.on('submit', function (e) {
    var ok = true;
    $form.find('input, select, textarea').each(function () {
      if (rules[this.name] && !checkField($(this))) ok = false;
    });
    $.each(groups, function (name) { if (!checkGroup(name)) ok = false; });
    updateProgress();

    if (!ok) {
      e.preventDefault();
      updateNote();
      var $first = $('.has-error, .group-error').first();
      $('html, body').animate({ scrollTop: $first.offset().top - 90 }, 300);
      $first.find('input, select, textarea').first().trigger('focus');
      return;
    }
    updateNote();
    $form.find('.submit').prop('disabled', true).html('Sending&hellip;');

    /* On static GitHub Pages hosts (no PHP runtime), render the entry pass
       client-side using the same markup and styles as api/register.php.
       Local PHP servers and Vercel still POST straight to api/register.php. */
    if (/(^|\.)github\.io$/i.test(window.location.hostname)) {
      e.preventDefault();
      renderStaticPass();
    }
  });

  function escHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function formatIstNow() {
    var d = new Date(Date.now() + (330 + new Date().getTimezoneOffset()) * 60000);
    var months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    return ('0' + d.getDate()).slice(-2) + ' ' + months[d.getMonth()] + ' ' + d.getFullYear()
      + ', ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }

  function formatDob(iso) {
    var p = iso.split('-');
    var months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    var age = Math.floor((EVENT_DAY - new Date(iso)) / (365.25 * 864e5));
    return p[2] + ' ' + months[parseInt(p[1], 10) - 1] + ' ' + p[0] + ' · age ' + age;
  }

  function computeHashHex(input, cb) {
    if (window.crypto && window.crypto.subtle && window.TextEncoder) {
      window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(input)).then(function (buf) {
        var bytes = new Uint8Array(buf), hex = '';
        for (var i = 0; i < bytes.length; i++) hex += ('0' + bytes[i].toString(16)).slice(-2);
        cb(hex);
      }).catch(function () { cb(fallbackHex(input)); });
    } else {
      cb(fallbackHex(input));
    }
  }

  function fallbackHex(input) {
    var h = 2166136261, out = '';
    for (var round = 0; round < 8; round++) {
      for (var i = 0; i < input.length; i++) {
        h ^= input.charCodeAt(i) + round;
        h = Math.imul(h, 16777619);
      }
      out += ('00000000' + (h >>> 0).toString(16)).slice(-8);
    }
    return out;
  }

  function renderStaticPass() {
    var name = $.trim($('[name=name]').val()).replace(/\s+/g, ' ');
    var email = $.trim($('[name=email]').val());
    var phone = $.trim($('[name=phone]').val()).replace(/\D/g, '');
    var dob = $.trim($('[name=dob]').val());
    var gender = $('[name=gender]').val();
    var college = $.trim($('[name=college]').val()).replace(/\s+/g, ' ');
    var usn = $.trim($('[name=usn]').val()).toUpperCase();
    var branch = $('[name=branch]').val();
    var semester = $('[name=semester]').val();
    var mode = $('input[name=mode]:checked').val();
    var teamName = $.trim($('[name=team_name]').val());
    var teamSize = $('[name=team_size]').val();
    var track = $('input[name=track]:checked').val();
    var tshirt = $('[name=tshirt]').val();
    var food = $('input[name=food]:checked').val();
    var statement = $.trim($('[name=statement]').val());
    var skills = $('input[name="skills[]"]:checked').map(function () { return this.value; }).get();

    computeHashHex(email + '|' + usn + '|' + Date.now(), function (hash) {
      var regId = 'BB27-' + hash.slice(0, 4).toUpperCase() + '-' + hash.slice(4, 8).toUpperCase();
      var x = 0, bars = '';
      var slice = hash.slice(8, 52);
      for (var i = 0; i < slice.length; i++) {
        var n = parseInt(slice[i], 16);
        var w = 1 + (n % 3);
        bars += '<rect x="' + x + '" width="' + w + '" height="74"/>';
        x += w + 1 + Math.floor(n / 8);
      }
      var barcode = '<svg class="barcode" viewBox="0 0 ' + x + ' 74" preserveAspectRatio="none" aria-hidden="true">' + bars + '</svg>';
      var entry = mode === 'Team' ? 'Team \u201C' + escHtml(teamName) + '\u201D of ' + escHtml(teamSize) : 'Solo';
      var details = [
        ['E-mail', escHtml(email)],
        ['Mobile', '+91 ' + phone.slice(0, 5) + ' ' + phone.slice(5)],
        ['Date of birth', formatDob(dob)],
        ['Gender', escHtml(gender)],
        ['Branch', escHtml(branch)],
        ['Semester', escHtml(semester)],
        ['Entry', entry],
        ['T-shirt', escHtml(tshirt)],
        ['Food', escHtml(food)]
      ];
      var detailHtml = details.map(function (row) {
        return '<div><dt>' + row[0] + '</dt><dd>' + row[1] + '</dd></div>';
      }).join('');
      var skillHtml = skills.map(function (s) { return '<li>' + escHtml(s) + '</li>'; }).join('');
      document.title = 'Entry pass — ' + name;
      $('body').html(
        '<div class="result">'
        + '<div class="result__top">'
        + '<span>Application received · <b>BUILD/BREAK \'27</b></span>'
        + '<div class="actions">'
        + '<button class="btn btn--solid" type="button" onclick="window.print()">Print pass</button>'
        + '<a class="btn" href="./">New application</a>'
        + '</div></div>'
        + '<article class="pass pass--' + track.toLowerCase() + '">'
        + '<div class="pass__main">'
        + '<div class="pass__kicker"><span>Entry pass · 13–14 Feb 2027</span><span>Submitted ' + formatIstNow() + ' IST</span></div>'
        + '<h1 class="pass__name">' + escHtml(name) + '</h1>'
        + '<p class="pass__sub">' + escHtml(usn) + ' · ' + escHtml(college) + '</p>'
        + '<span class="pass__track">' + escHtml(track) + ' track</span>'
        + '<dl class="details">' + detailHtml + '</dl>'
        + '<ul class="tags" aria-label="Skills">' + skillHtml + '</ul>'
        + '<blockquote class="quote">' + escHtml(statement).replace(/\n/g, '<br>') + '<footer>Statement of intent</footer></blockquote>'
        + '</div>'
        + '<aside class="pass__stub">'
        + '<span class="stub__label">Registration ID</span>'
        + '<span class="stub__id">' + regId + '</span>'
        + barcode
        + '<p class="stub__small">Gate opens 08:30<br>Bring your college ID<br>Bengaluru</p>'
        + '<span class="stub__admit">Admit one</span>'
        + '</aside></article>'
        + '<p class="result__note">Displayed client-side on GitHub Pages static preview (nothing was stored). The full server-side PHP handler (api/register.php) is included in the repository for PHP/Vercel hosting.</p>'
        + '</div>'
      );
      window.scrollTo(0, 0);
    });
  }

  /* If the page comes back from the browser cache, re-enable the button */
  $(window).on('pageshow', function () {
    $form.find('.submit').prop('disabled', false).html('Submit application <span aria-hidden="true">→</span>');
    updateProgress();
  });
});
