// --------------------------------------------------
// 1. 初期化処理（生年月日のプルダウン生成など）
// --------------------------------------------------
const yearSelect = document.getElementById('birthYear');
for (let i = 2026; i >= 1990; i--) yearSelect.add(new Option(i, i));

const monthSelect = document.getElementById('birthMonth');
for (let i = 1; i <= 12; i++) monthSelect.add(new Option(i, i));

const daySelect = document.getElementById('birthDay');
for (let i = 1; i <= 31; i++) daySelect.add(new Option(i, i));

function generateTimeOptions(selectId, startHour, endHour) {
  const select = document.getElementById(selectId);
  if (!select) return;
  for (let h = startHour; h <= endHour; h++) {
    for (let m = 0; m < 60; m += 30) {
      const hh = h.toString().padStart(2, '0');
      const mm = m.toString().padStart(2, '0');
      select.add(new Option(`${hh}:${mm}`, `${hh}:${mm}`));
    }
  }
}

generateTimeOptions('wakeTime', 5, 9);
document.getElementById('wakeTime').add(new Option('10:00以降', '10:00以降'));

generateTimeOptions('sleepTime', 18, 23);
document.getElementById('sleepTime').add(new Option('0:00以降', '0:00以降'));


// --------------------------------------------------
// 2. UI制御処理（排他制御・グレーアウト）
// --------------------------------------------------

// (1) 発育記録の排他制御
function setupExclusiveSelection(yearId, monthId, notYetId, unknownId) {
  const year = document.getElementById(yearId);
  const month = document.getElementById(monthId);
  const notYet = document.getElementById(notYetId);
  const unknown = document.getElementById(unknownId);

  function updateState() {
    const hasDate = year.value !== "" || month.value !== "";
    const isNotYet = notYet.checked;
    const isUnknown = unknown.checked;

    if (hasDate) {
      notYet.disabled = true;
      unknown.disabled = true;
    } else {
      notYet.disabled = isUnknown; 
      unknown.disabled = isNotYet; 
    }

    if (isNotYet || isUnknown) {
      year.disabled = true;
      month.disabled = true;
      year.value = "";
      month.value = "";
    } else {
      year.disabled = false;
      month.disabled = false;
    }
  }

  year.addEventListener('change', updateState);
  month.addEventListener('change', updateState);
  notYet.addEventListener('change', updateState);
  unknown.addEventListener('change', updateState);
}

setupExclusiveSelection('neckYear', 'neckMonth', 'neckNotYet', 'neckUnknown');
setupExclusiveSelection('walkYear', 'walkMonth', 'walkNotYet', 'walkUnknown');

// (2) 食事「食べない」の排他制御
const eatStyleCheckboxes = document.querySelectorAll('input[name="eatStyle"]:not(#eatStyleNone)');
const eatStyleNone = document.getElementById('eatStyleNone');

if (eatStyleNone) {
  eatStyleNone.addEventListener('change', (e) => {
    if (e.target.checked) {
      eatStyleCheckboxes.forEach(cb => {
        cb.checked = false;
        cb.disabled = true;
      });
    } else {
      eatStyleCheckboxes.forEach(cb => {
        cb.disabled = false;
      });
    }
  });
}

// (3) 睡眠：「誰と寝るか」で「その他」を選んだ時だけテキスト入力を許可
const sleepWithSelect = document.getElementById('sleepWithSelect');
const sleepWithOther = document.getElementById('sleepWithOther');

if (sleepWithSelect && sleepWithOther) {
  sleepWithSelect.addEventListener('change', (e) => {
    if (e.target.value === 'その他') {
      sleepWithOther.disabled = false;
      sleepWithOther.focus();
    } else {
      sleepWithOther.disabled = true;
      sleepWithOther.value = ''; 
    }
  });
}

// (4) 排泄：便秘の連動と排他制御
const constipationRadios = document.querySelectorAll('input[name="constipation"]');
const constipationDays = document.getElementById('constipationDays');

if (constipationRadios.length > 0 && constipationDays) {
  constipationRadios.forEach(radio => {
    radio.addEventListener('change', (e) => {
      if (e.target.value === 'する') {
        constipationDays.disabled = false;
      } else {
        constipationDays.disabled = true;
        constipationDays.value = ''; // 選んでいた日数をリセット
      }
    });
  });
}

// (5) アレルギー：「有」のテキスト入力連動（無の場合は入力不可）
const allergyRadios = document.querySelectorAll('input[name="allergy"]');
const allergyDetail = document.getElementById('allergyDetail');

allergyRadios.forEach(radio => {
  radio.addEventListener('change', (e) => {
    if (e.target.value === '有') {
      allergyDetail.disabled = false;
      allergyDetail.required = true;
      allergyDetail.focus();
    } else {
      allergyDetail.disabled = true;
      allergyDetail.required = false;
      allergyDetail.value = ''; 
    }
  });
});


// --------------------------------------------------
// 3. 送信時処理（バリデーション＆PDF用HTML生成）
// --------------------------------------------------
document.getElementById('submitBtn').addEventListener('click', () => {
  const form = document.getElementById('karteForm');

  // HTML標準のバリデーション
  if (!form.reportValidity()) return;

  // 基本情報：「主な育児者」のチェック
  const caregivers = document.querySelectorAll('input[name="caregiver"]:checked');
  const caregiverOther = document.getElementById('caregiverOther').value;
  if (caregivers.length === 0 && caregiverOther.trim() === "") {
    alert("【エラー】主な育児者を1つ以上選択するか、「その他」に入力してください。");
    return;
  }

  // 基本情報：発育記録のチェック（歳は未選択を許容し、ヶ月のみ必須化）
  function checkDevelopment(monthId, notYetId, unknownId, itemName) {
    const m = document.getElementById(monthId).value;
    const isChecked = document.getElementById(notYetId).checked || document.getElementById(unknownId).checked;
    
    if (!isChecked && m === "") {
      alert(`【エラー】${itemName} は、「ヶ月」を選択するか、チェックボックスを選択してください。`);
      return false;
    }
    return true;
  }
  if (!checkDevelopment('neckMonth', 'neckNotYet', 'neckUnknown', '首のすわり')) return;
  if (!checkDevelopment('walkMonth', 'walkNotYet', 'walkUnknown', '歩き始め')) return;

  // 食事：「食べ方」のチェック
  const eatStyles = document.querySelectorAll('input[name="eatStyle"]:checked');
  if (eatStyles.length === 0) {
    alert("【エラー】食事の「食べ方」を1つ以上選択してください。");
    return;
  }

  // 睡眠：「誰と寝るか」のその他チェック
  if (sleepWithSelect.value === 'その他' && sleepWithOther.value.trim() === '') {
    alert("【エラー】寝る時の付き添いで「その他」を選んだ場合は、誰と寝るかを入力してください。");
    return;
  }

  // 排泄：「排泄の様子」のチェック
  const toiletStyles = document.querySelectorAll('input[name="toiletStyle"]:checked');
  if (toiletStyles.length === 0) {
    alert("【エラー】排泄の様子を1つ以上選択してください。");
    return;
  }

  // 排泄：「便秘」のチェック
  const constipationYes = document.querySelector('input[name="constipation"][value="する"]');
  if (constipationYes && constipationYes.checked && constipationDays.value === "") {
    alert("【エラー】便秘を「する」と選択した場合、何日に一回かを選択してください。");
    return;
  }

  // 言葉：「言葉の様子」の必須チェック
  const wordStyles = document.querySelectorAll('input[name="wordStyle"]:checked');
  if (wordStyles.length === 0) {
    alert("【エラー】「言葉の様子」を1つ以上選択してください。");
    return;
  }

  // 遊び：「遊び方」の必須チェック
  const playStyles = document.querySelectorAll('input[name="playStyle"]:checked');
  if (playStyles.length === 0) {
    alert("【エラー】「遊び方」を1つ以上選択してください。");
    return;
  }

  // アレルギー：「有」の場合の詳細入力チェック
  const allergyYes = document.querySelector('input[name="allergy"][value="有"]');
  if (allergyYes && allergyYes.checked && allergyDetail.value.trim() === '') {
    alert("【エラー】アレルギーが「有」の場合は、詳細を詳しく記入してください。");
    return;
  }

  // =========================================================
  // ★ ここから印刷用（A4レポート）レイアウトへのデータ流し込み
  // =========================================================
  
  // データ取得用のヘルパー関数
  const getVal = (id) => document.getElementById(id) ? document.getElementById(id).value : '';
  const getRadioVal = (name) => {
    const el = document.querySelector(`input[name="${name}"]:checked`);
    return el ? el.value : '';
  };
  const getCheckVals = (name) => {
    return Array.from(document.querySelectorAll(`input[name="${name}"]:checked`)).map(e => e.value);
  };
  const getDevStatus = (yId, mId, notId, unkId) => {
    if (document.getElementById(notId).checked) return document.getElementById(notId).value;
    if (document.getElementById(unkId).checked) return document.getElementById(unkId).value;
    const y = getVal(yId);
    const m = getVal(mId);
    if (y === "") return `${m}ヶ月`;
    return `${y}歳 ${m}ヶ月`;
  };

  // 配列を「・〇〇」の箇条書きHTMLに変換するヘルパー関数
  const formatList = (arr) => {
    if (!arr || arr.length === 0) return '特になし';
    return arr.map(item => `<div class="print-list-item">・${item}</div>`).join('');
  };

  // --- ヘッダー・基本情報 ---
  document.getElementById('p-school').innerText = getVal('schoolName');
  const today = new Date(); // 作成日（現在日）
  document.getElementById('p-today').innerText = `${today.getFullYear()}年${today.getMonth()+1}月${today.getDate()}日`;
  
  document.getElementById('p-name').innerText = getVal('childName');
  document.getElementById('p-kana').innerText = getVal('childNameKana');
  document.getElementById('p-birth').innerText = `${getVal('birthYear')}年 ${getVal('birthMonth')}月 ${getVal('birthDay')}日生`;
  
  let cgArr = getCheckVals('caregiver');
  if (getVal('caregiverOther')) cgArr.push(getVal('caregiverOther'));
  document.getElementById('p-caregivers').innerText = cgArr.join('、');
  
  document.getElementById('p-nickname').innerText = getVal('nickname');
  document.getElementById('p-neck').innerText = getDevStatus('neckYear', 'neckMonth', 'neckNotYet', 'neckUnknown');
  document.getElementById('p-walk').innerText = getDevStatus('walkYear', 'walkMonth', 'walkNotYet', 'walkUnknown');

  // --- 左カラム：食事・睡眠・排泄 ---
  document.getElementById('p-eatStyle').innerHTML = formatList(getCheckVals('eatStyle'));
  document.getElementById('p-breakfast').innerText = `${getRadioVal('breakfast')} （量：${getRadioVal('mealAmount')}）`;
  document.getElementById('p-dislikes').innerText = getVal('dislikes') || '特になし';
  document.getElementById('p-mealOther').innerText = getVal('mealOther') || '特になし';

  document.getElementById('p-sleepTime').innerHTML = `<div class="print-list-item">・起床：${getVal('wakeTime')}頃</div><div class="print-list-item">・就寝：${getVal('sleepTime')}頃</div>`;
  let sleepWith = getVal('sleepWithSelect');
  if (sleepWith === 'その他') sleepWith = getVal('sleepWithOther');
  document.getElementById('p-nap').innerHTML = `<div class="print-list-item">・昼寝：${getVal('napTime')}</div><div class="print-list-item">・誰と：${sleepWith}</div>`;
  document.getElementById('p-sleepStyle').innerHTML = formatList(getCheckVals('sleepStyle'));
  document.getElementById('p-sleepHabit').innerText = getVal('sleepHabit') || '特になし';
  document.getElementById('p-sleepOther').innerText = getVal('sleepOther') || '特になし';

  document.getElementById('p-diaper').innerText = getRadioVal('diaper');
  document.getElementById('p-toiletStyle').innerHTML = formatList(getCheckVals('toiletStyle'));
  document.getElementById('p-bedwetting').innerText = getRadioVal('bedwetting');
  
  let poopStr = `1日 ${getVal('poopCount')}回`;
  if (getRadioVal('constipation') === 'する') poopStr += `<br>（便秘：${getVal('constipationDays')}日に1回）`;
  else poopStr += `<br>（便秘：しない）`;
  document.getElementById('p-poop').innerHTML = poopStr;
  document.getElementById('p-toiletOther').innerText = getVal('toiletOther') || '特になし';

  // --- 右カラム：着脱・言葉・遊び ---
  document.getElementById('p-clothes').innerText = getRadioVal('clothes');
  document.getElementById('p-clothesStyle').innerHTML = formatList(getCheckVals('clothesStyle'));
  document.getElementById('p-cleanStyle').innerHTML = formatList(getCheckVals('cleanStyle'));
  document.getElementById('p-teeth').innerText = getRadioVal('teeth');
  document.getElementById('p-cleanOther').innerText = getVal('cleanOther') || '特になし';

  document.getElementById('p-wordStyle').innerHTML = formatList(getCheckVals('wordStyle'));
  document.getElementById('p-wordOther').innerText = getVal('wordOther') || '特になし';

  document.getElementById('p-playEnv').innerHTML = `<div class="print-list-item">・安全な遊び場：${getRadioVal('playground')}</div><div class="print-list-item">・近所の友だち：${getRadioVal('friends')}</div>`;
  document.getElementById('p-playStyle').innerHTML = formatList(getCheckVals('playStyle'));
  document.getElementById('p-cleanup').innerText = getRadioVal('cleanup');
  
  let favPlay = [];
  if (getVal('playOutdoor')) favPlay.push(`戸外：${getVal('playOutdoor')}`);
  if (getVal('playIndoor')) favPlay.push(`室内：${getVal('playIndoor')}`);
  document.getElementById('p-favoritePlay').innerHTML = formatList(favPlay);
  document.getElementById('p-playOther').innerText = getVal('playOther') || '特になし';

  // --- アレルギー・保護者から ---
  let allergyStatus = getRadioVal('allergy');
  if (allergyStatus === '有') {
    document.getElementById('p-allergy').innerText = `【有】 ${getVal('allergyDetail')}`;
  } else {
    document.getElementById('p-allergy').innerText = '無';
  }
  document.getElementById('p-parentNotes').innerText = getVal('parentNotes') || '特になし';

  // ブラウザのネイティブ印刷ダイアログ（PDF作成）を呼び出し
  window.print();
});