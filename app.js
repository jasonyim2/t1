// 구구단 앱용 코어 스크립트 (app.js)

// 1. 상태 관리
const state = {
  currentView: 'home', // 'home', 'learn', 'quiz', 'result'
  selectedDan: 2,
  soundEnabled: true,
  
  // 학습 모드용
  activeLearnRow: 1, // 1~9
  
  // 퀴즈 모드용
  quizMode: 'all', // 'all' (전체단) 또는 특정 숫자 (예: 2~9)
  questions: [],
  currentQuestionIdx: 0,
  score: 0,
  combo: 0,
  answersLog: [], // { question: '3 x 4', answer: 12, userAnswer: 12, isCorrect: true }
};

// 2. 귀여운 아이콘 SVG 코드 정의 (체리, 딸기, 쿠키, 별, 바나나, 사탕)
const SVG_ICONS = {
  strawberry: `<svg viewBox="0 0 100 100" width="100%" height="100%"><path d="M50 15 C65 15, 85 30, 80 65 C76 82, 55 95, 50 95 C45 95, 24 82, 20 65 C15 30, 35 15, 50 15 Z" fill="#FF5A5F"/><path d="M50 8 C53 8, 55 18, 50 25 C45 18, 47 8, 50 8 M40 10 Q50 20 60 10 Q50 15 40 10" fill="#06D6A0"/><circle cx="35" cy="40" r="3" fill="#FFF" opacity="0.8"/><circle cx="65" cy="40" r="3" fill="#FFF" opacity="0.8"/><circle cx="50" cy="50" r="3" fill="#FFF" opacity="0.8"/><circle cx="38" cy="65" r="3" fill="#FFF" opacity="0.8"/><circle cx="62" cy="65" r="3" fill="#FFF" opacity="0.8"/><circle cx="50" cy="78" r="3" fill="#FFF" opacity="0.8"/></svg>`,
  star: `<svg viewBox="0 0 100 100" width="100%" height="100%"><polygon points="50,5 64,36 98,36 70,57 81,91 50,70 19,91 30,57 2,36 36,36" fill="#FFD166" stroke="#FFF" stroke-width="4" stroke-linejoin="round"/></svg>`,
  cookie: `<svg viewBox="0 0 100 100" width="100%" height="100%"><circle cx="50" cy="50" r="42" fill="#DDB892" stroke="#B08968" stroke-width="5"/><circle cx="32" cy="35" r="6" fill="#6F4E37"/><circle cx="65" cy="32" r="5" fill="#6F4E37"/><circle cx="48" cy="55" r="6" fill="#6F4E37"/><circle cx="30" cy="68" r="5" fill="#6F4E37"/><circle cx="68" cy="62" r="7" fill="#6F4E37"/></svg>`,
  cherry: `<svg viewBox="0 0 100 100" width="100%" height="100%"><path d="M35 50 Q45 20 65 15 Q55 35 60 50" fill="none" stroke="#70E000" stroke-width="4" stroke-linecap="round"/><circle cx="30" cy="68" r="18" fill="#D90429"/><circle cx="68" cy="68" r="18" fill="#D90429"/><path d="M65 15 C75 10 82 25 65 15" fill="#38B000"/></svg>`,
  banana: `<svg viewBox="0 0 100 100" width="100%" height="100%"><path d="M20 30 C45 30, 80 50, 75 85 C65 75, 40 60, 20 65 C15 50, 10 40, 20 30" fill="#FFEA00" stroke="#E5B800" stroke-width="4" stroke-linejoin="round"/><path d="M16 28 L22 34" stroke="#5C4033" stroke-width="6" stroke-linecap="round"/></svg>`,
  candy: `<svg viewBox="0 0 100 100" width="100%" height="100%"><path d="M15 35 L30 50 L15 65 Z" fill="#FF99C8" stroke="#FFF" stroke-width="3"/><path d="M85 35 L70 50 L85 65 Z" fill="#FF99C8" stroke="#FFF" stroke-width="3"/><circle cx="50" cy="50" r="22" fill="#A9DEF9" stroke="#FFF" stroke-width="4"/><path d="M36 50 C40 35, 60 35, 64 50" fill="none" stroke="#FFF" stroke-width="3"/></svg>`
};

const ICON_KEYS = Object.keys(SVG_ICONS);

// 단별 지정 아이콘 (각 단에 귀여운 맛을 살리기 위해 매핑)
const DAN_ICONS = {
  2: 'strawberry',
  3: 'star',
  4: 'cookie',
  5: 'banana',
  6: 'cherry',
  7: 'candy',
  8: 'star',
  9: 'cookie'
};

// 3. Web Audio API 사운드 합성 매니저
let audioCtx = null;

function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
}

function playSynthSound(freqs, durations, type = 'sine', volume = 0.15) {
  if (!state.soundEnabled) return;
  initAudio();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }

  const now = audioCtx.currentTime;
  let timeOffset = 0;

  freqs.forEach((freq, index) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + timeOffset);
    
    // 볼륨 엔벨로프
    gain.gain.setValueAtTime(volume, now + timeOffset);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + timeOffset + durations[index]);
    
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    
    osc.start(now + timeOffset);
    osc.stop(now + timeOffset + durations[index]);
    
    timeOffset += durations[index] * 0.8; // 약간씩 겹쳐서 자연스러운 흐름 생성
  });
}

const SoundManager = {
  click: () => {
    playSynthSound([440], [0.08], 'sine', 0.1);
  },
  
  success: (combo = 0) => {
    // 콤보가 올라갈수록 소리 피치(Pitch)가 높아지는 효과 추가
    const factor = 1 + (combo * 0.08);
    const baseFreqs = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6 (화사한 도미솔도)
    const freqs = baseFreqs.map(f => f * factor);
    const durations = [0.08, 0.08, 0.08, 0.15];
    playSynthSound(freqs, durations, 'triangle', 0.15);
  },
  
  fail: () => {
    // 띠요옹~ 하는 떨어지는 오답 효과음 (피치 스윕)
    if (!state.soundEnabled) return;
    initAudio();
    const now = audioCtx.currentTime;
    
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.linearRampToValueAtTime(80, now + 0.4);
    
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.linearRampToValueAtTime(0.001, now + 0.4);
    
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    
    osc.start(now);
    osc.stop(now + 0.4);
  },
  
  win: () => {
    // 퀴즈 백점 완료 시 축배 아르페지오
    const freqs = [523.25, 587.33, 659.25, 698.46, 783.99, 880.00, 987.77, 1046.50, 1318.51, 1567.98, 2093.00];
    const durations = Array(freqs.length).fill(0.06);
    durations[durations.length - 1] = 0.3;
    playSynthSound(freqs, durations, 'sine', 0.15);
  },
  
  levelUp: () => {
    // 단을 마스터하거나 카드 누를 때 상큼하게 상승하는 멜로디
    playSynthSound([587.33, 880.00, 1174.66], [0.1, 0.1, 0.2], 'triangle', 0.12);
  }
};

// 4. 컨페티(꽃가루) 효과 연출용 클래스
class ConfettiEffect {
  constructor() {
    this.canvas = document.getElementById('confetti-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = [];
    this.animationFrame = null;
    this.colors = ['#FF6B8B', '#FFBE0B', '#06D6A0', '#3A86FF', '#FF9F1C', '#E4C1F9'];
    
    window.addEventListener('resize', () => this.resizeCanvas());
    this.resizeCanvas();
  }
  
  resizeCanvas() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }
  
  createParticle(x, y) {
    return {
      x: x,
      y: y,
      size: Math.random() * 8 + 6,
      color: this.colors[Math.floor(Math.random() * this.colors.length)],
      speedX: Math.random() * 10 - 5,
      speedY: Math.random() * -15 - 5,
      rotation: Math.random() * 360,
      rotationSpeed: Math.random() * 10 - 5,
      gravity: 0.4,
      opacity: 1
    };
  }
  
  burst(x, y, count = 60) {
    this.resizeCanvas();
    for (let i = 0; i < count; i++) {
      this.particles.push(this.createParticle(x, y));
    }
    if (!this.animationFrame) {
      this.animate();
    }
  }
  
  animate() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.speedY += p.gravity;
      p.x += p.speedX;
      p.y += p.speedY;
      p.rotation += p.rotationSpeed;
      p.opacity -= 0.015;
      
      this.ctx.save();
      this.ctx.globalAlpha = p.opacity;
      this.ctx.translate(p.x, p.y);
      this.ctx.rotate((p.rotation * Math.PI) / 180);
      this.ctx.fillStyle = p.color;
      this.ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      this.ctx.restore();
      
      if (p.opacity <= 0 || p.y > this.canvas.height) {
        this.particles.splice(i, 1);
      }
    }
    
    if (this.particles.length > 0) {
      this.animationFrame = requestAnimationFrame(() => this.animate());
    } else {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      this.animationFrame = null;
    }
  }
}

let confetti = null;

// 5. 구구단 한글 챈트 발음 생성 도우미
const KOR_NUMBERS = {
  1: '일', 2: '이', 3: '삼', 4: '사', 5: '오', 6: '육', 7: '칠', 8: '팔', 9: '구'
};

function getResultChant(num) {
  if (num <= 9) return KOR_NUMBERS[num];
  
  const ten = Math.floor(num / 10);
  const unit = num % 10;
  
  let tenStr = ten === 1 ? '십' : KOR_NUMBERS[ten] + '십';
  let unitStr = unit === 0 ? '' : KOR_NUMBERS[unit];
  
  return tenStr + unitStr;
}

function getGugudanChant(dan, val) {
  const result = dan * val;
  const danStr = KOR_NUMBERS[dan];
  const valStr = KOR_NUMBERS[val];
  const resStr = getResultChant(result);
  
  if (val === 1) {
    return `${danStr} ${valStr}은 ${resStr}`;
  } else {
    // 2 2 4 -> "이 이 사", 9 9 81 -> "구 구 팔십일"
    return `${danStr} ${valStr} ${resStr}`;
  }
}

// 6. 캐릭터 마스코트 애니메이션 제어
const MascotController = {
  setNormal: () => {
    const mascot = document.getElementById('main-mascot');
    if (mascot) {
      mascot.className = 'mascot-container';
    }
    const speech = document.getElementById('mascot-speech');
    if (speech) {
      speech.innerText = '구구단 놀이 나랑 같이 할래?';
    }
  },
  
  setHappy: (text = '우와! 정말 대단해! 짝짝짝!') => {
    const mascot = document.getElementById('main-mascot');
    if (mascot) {
      mascot.className = 'mascot-container state-happy';
    }
    const speech = document.getElementById('mascot-speech');
    if (speech) {
      speech.innerText = text;
    }
    // 1.8초 뒤 다시 일반 상태로 리셋
    setTimeout(() => {
      if (mascot && mascot.classList.contains('state-happy')) {
        MascotController.setNormal();
      }
    }, 1800);
  },
  
  setSad: (text = '아이코! 아쉽다! 다시 한 번 생각해보자!') => {
    const mascot = document.getElementById('main-mascot');
    if (mascot) {
      mascot.className = 'mascot-container state-sad';
    }
    const speech = document.getElementById('mascot-speech');
    if (speech) {
      speech.innerText = text;
    }
    setTimeout(() => {
      if (mascot && mascot.classList.contains('state-sad')) {
        MascotController.setNormal();
      }
    }, 1800);
  }
};

// 7. 시각화 그리드 렌더링
function renderVisualHelper(dan, val) {
  const container = document.getElementById('visual-grid');
  const summaryEl = document.getElementById('visual-summary');
  
  if (!container || !summaryEl) return;
  
  container.innerHTML = '';
  
  // 예쁜 과일 아이콘 열쇠 가져오기
  const iconKey = DAN_ICONS[dan] || 'star';
  const iconSvg = SVG_ICONS[iconKey];
  
  // m개의 그룹(바구니)을 만들고, 각 그룹에 d개의 아이콘 배치
  // 3 x 4 이면 3개의 주머니 안에 4개씩 사탕이 들어있는 모습으로 시각화
  container.style.gridTemplateColumns = `repeat(auto-fit, minmax(80px, 1fr))`;
  
  for (let g = 0; g < val; g++) {
    const groupDiv = document.createElement('div');
    groupDiv.className = 'vis-group';
    
    for (let i = 0; i < dan; i++) {
      const itemDiv = document.createElement('div');
      itemDiv.className = 'vis-item';
      itemDiv.innerHTML = iconSvg;
      groupDiv.appendChild(itemDiv);
    }
    container.appendChild(groupDiv);
  }
  
  summaryEl.innerHTML = `
    <div><span class="vis-math-highlight">${dan}</span>개씩 <span class="vis-math-highlight">${val}</span>묶음은 모두 몇 개일까요?</div>
    <div style="font-size: 1.6rem; margin-top: 10px; font-weight: bold; color: #FF6B8B;">
      ${dan} &times; ${val} = ${dan * val} (${getResultChant(dan * val)}!)
    </div>
  `;
}

// 8. 학습 뷰 렌더링
function showLearnView(dan) {
  state.selectedDan = dan;
  state.currentView = 'learn';
  
  document.getElementById('home-view').style.display = 'none';
  document.getElementById('quiz-view').style.display = 'none';
  document.getElementById('result-view').style.display = 'none';
  document.getElementById('learn-view').style.display = 'flex';
  
  // 버튼 액티브 상태 변경
  document.getElementById('btn-mode-learn').className = 'btn btn-pink';
  document.getElementById('btn-mode-quiz').className = 'btn btn-yellow';
  
  const container = document.getElementById('learn-rows-container');
  container.innerHTML = '';
  
  document.getElementById('learn-dan-title').innerText = `🎒 알록달록 ${dan}단 공부방`;
  
  for (let i = 1; i <= 9; i++) {
    const row = document.createElement('div');
    row.className = `learn-row ${i === state.activeLearnRow ? 'active' : ''}`;
    row.dataset.val = i;
    
    const chant = getGugudanChant(dan, i);
    
    row.innerHTML = `
      <div class="learn-expr">${dan} &times; ${i}</div>
      <div class="learn-chant">"${chant}"</div>
      <div class="learn-result">${dan * i}</div>
    `;
    
    row.addEventListener('click', () => {
      SoundManager.click();
      document.querySelectorAll('.learn-row').forEach(r => r.classList.remove('active'));
      row.classList.add('active');
      state.activeLearnRow = i;
      renderVisualHelper(dan, i);
    });
    
    container.appendChild(row);
  }
  
  // 기본 첫 번째 식 시각화 렌더링
  state.activeLearnRow = 1;
  renderVisualHelper(dan, 1);
  MascotController.setHappy(`아하! ${dan}단을 함께 재미있게 마스터해 볼까?`);
}

// 9. 퀴즈 만들기 & 로직
function generateQuiz(mode) {
  state.quizMode = mode;
  state.questions = [];
  state.currentQuestionIdx = 0;
  state.score = 0;
  state.combo = 0;
  state.answersLog = [];
  
  // 10문제 생성
  for (let i = 0; i < 10; i++) {
    let qDan, qVal;
    
    if (mode === 'all') {
      qDan = Math.floor(Math.random() * 8) + 2; // 2~9단
    } else {
      qDan = parseInt(mode);
    }
    
    qVal = Math.floor(Math.random() * 9) + 1; // 1~9
    
    const answer = qDan * qVal;
    
    // 오답 보기용 스마트 디스트랙터 생성
    const distractors = new Set();
    
    // 1. 비슷한 숫자(앞뒤 곱하기)
    distractors.add(qDan * Math.max(1, qVal - 1));
    distractors.add(qDan * Math.min(9, qVal + 1));
    distractors.add((qDan + 1) * qVal);
    distractors.add(Math.max(2, qDan - 1) * qVal);
    
    // 2. 다른 랜덤 구구단 결과
    while (distractors.size < 3) {
      const rd = Math.floor(Math.random() * 8) + 2;
      const rv = Math.floor(Math.random() * 9) + 1;
      const rAns = rd * rv;
      if (rAns !== answer) {
        distractors.add(rAns);
      }
    }
    
    // 최종 보기 4개 만들기
    const choices = Array.from(distractors).slice(0, 3);
    choices.push(answer);
    
    // 보기 셔플
    choices.sort(() => Math.random() - 0.5);
    
    state.questions.push({
      dan: qDan,
      val: qVal,
      question: `${qDan} &times; ${qVal}`,
      answer: answer,
      choices: choices
    });
  }
}

function showQuizQuestion() {
  const currentQ = state.questions[state.currentQuestionIdx];
  
  // 진행바 갱신
  const progressPercent = (state.currentQuestionIdx / state.questions.length) * 100;
  document.getElementById('quiz-progress').style.width = `${progressPercent}%`;
  
  // 점수판 갱신
  document.getElementById('quiz-score').innerText = `점수: ${state.score}점`;
  
  // 콤보 갱신
  const comboEl = document.getElementById('quiz-combo');
  if (state.combo > 0) {
    comboEl.style.display = 'flex';
    comboEl.innerHTML = `🔥 ${state.combo} 콤보!`;
  } else {
    comboEl.style.display = 'none';
  }
  
  // 문제 텍스트 출력
  document.getElementById('question-text').innerHTML = `${currentQ.dan} &times; ${currentQ.val} = ?`;
  
  // 보기 풍선 렌더링
  const optionsContainer = document.getElementById('quiz-options-container');
  optionsContainer.innerHTML = '';
  
  currentQ.choices.forEach((choice, index) => {
    const balloon = document.createElement('div');
    balloon.className = `option-balloon opt-${index}`;
    balloon.innerText = choice;
    
    balloon.addEventListener('click', (e) => {
      handleAnswer(choice, e.clientX, e.clientY);
    });
    
    optionsContainer.appendChild(balloon);
  });
  
  // 마스코트 지시 대사 변경
  const mascotSpeech = ['답이 적힌 풍선을 팡! 터뜨려줘!', '어느 풍선이 정답일까?', '맞혀봐 맞혀봐! 🎈', '정답을 꾹! 눌러봐!'][state.currentQuestionIdx % 4];
  document.getElementById('mascot-quiz-speech').innerText = mascotSpeech;
}

function handleAnswer(userAnswer, clickX, clickY) {
  const currentQ = state.questions[state.currentQuestionIdx];
  const isCorrect = (userAnswer === currentQ.answer);
  
  const overlay = document.getElementById('feedback-overlay');
  const stamp = document.getElementById('stamp-feedback');
  
  // 로그 기록
  state.answersLog.push({
    question: `${currentQ.dan} x ${currentQ.val}`,
    answer: currentQ.answer,
    userAnswer: userAnswer,
    isCorrect: isCorrect
  });
  
  overlay.className = 'feedback-overlay show';
  
  if (isCorrect) {
    state.score += 10;
    state.combo += 1;
    SoundManager.success(state.combo);
    confetti.burst(clickX || window.innerWidth / 2, clickY || window.innerHeight / 2, 40);
    
    stamp.className = 'stamp-effect stamp-correct';
    stamp.innerText = '정답!';
    
    MascotController.setHappy(['대단해!', '우와 맞혔어!', '천재 아냐?! 🌟', '최고야!'][Math.floor(Math.random() * 4)]);
  } else {
    state.combo = 0;
    SoundManager.fail();
    
    stamp.className = 'stamp-effect stamp-incorrect';
    stamp.innerText = '오답!';
    
    MascotController.setSad(`아쉽다! 정답은 ${currentQ.answer}이야!`);
  }
  
  // 피드백 0.9초 보여주고 다음 문제로
  setTimeout(() => {
    overlay.className = 'feedback-overlay';
    state.currentQuestionIdx++;
    
    if (state.currentQuestionIdx < state.questions.length) {
      showQuizQuestion();
    } else {
      showResultView();
    }
  }, 900);
}

function showQuizView(mode) {
  state.currentView = 'quiz';
  generateQuiz(mode);
  
  document.getElementById('home-view').style.display = 'none';
  document.getElementById('learn-view').style.display = 'none';
  document.getElementById('result-view').style.display = 'none';
  document.getElementById('quiz-view').style.display = 'flex';
  
  // 버튼 액티브 상태 변경
  document.getElementById('btn-mode-learn').className = 'btn btn-yellow';
  document.getElementById('btn-mode-quiz').className = 'btn btn-pink';
  
  showQuizQuestion();
}

// 10. 결과 뷰 렌더링
function showResultView() {
  state.currentView = 'result';
  
  document.getElementById('quiz-view').style.display = 'none';
  document.getElementById('result-view').style.display = 'flex';
  
  const finalScore = state.score;
  document.getElementById('final-score').innerText = `${finalScore}점`;
  
  // 꽃가루 연출
  if (finalScore >= 80) {
    SoundManager.win();
    confetti.burst(window.innerWidth / 3, window.innerHeight / 2, 50);
    confetti.burst((window.innerWidth / 3) * 2, window.innerHeight / 2, 50);
  } else {
    SoundManager.levelUp();
  }
  
  // 멘트 설정 및 도장
  const commentEl = document.getElementById('final-comment');
  const stampContainer = document.getElementById('result-stamp-box');
  stampContainer.innerHTML = '';
  
  if (finalScore === 100) {
    commentEl.innerText = '🎖️ 와! 구구단 왕이 나타났다! 백점 만점에 백점! 🎖️';
    const stamp = document.createElement('div');
    stamp.className = 'excellent-stamp';
    stampContainer.appendChild(stamp);
  } else if (finalScore >= 80) {
    commentEl.innerText = '👍 거의 다 맞혔어! 정말 대단한 실력이야! 조금만 더 하면 백점!';
    const stamp = document.createElement('div');
    stamp.className = 'excellent-stamp';
    stampContainer.appendChild(stamp);
  } else if (finalScore >= 50) {
    commentEl.innerText = '🌱 쑥쑥 성장하고 있어! 공부방에서 조금 더 복습해 볼까?';
  } else {
    commentEl.innerText = '🥚 괜찮아, 이제부터 시작이야! 구구랑 같이 한 단계씩 연습하자!';
  }
  
  // 오답 노트 리스트 출력
  const logContainer = document.getElementById('wrong-answers-log');
  logContainer.innerHTML = '';
  
  const wrongAnswers = state.answersLog.filter(log => !log.isCorrect);
  
  if (wrongAnswers.length === 0) {
    logContainer.innerHTML = '<div style="color: #06D6A0; font-size: 1.3rem;">틀린 문제가 없어요! 완벽해요! 🎉</div>';
  } else {
    wrongAnswers.forEach(log => {
      const item = document.createElement('div');
      item.style.background = '#FFF3F3';
      item.style.border = '2px solid #FFCCD5';
      item.style.borderRadius = '12px';
      item.style.padding = '8px 15px';
      item.style.margin = '5px 0';
      item.style.display = 'flex';
      item.style.justifyContent = 'space-between';
      item.innerHTML = `
        <span style="font-size: 1.2rem; color: #E63946;">${log.question}</span>
        <span style="font-size: 1.1rem; color: #888;">내 대답: ${log.userAnswer} (정답: <strong>${log.answer}</strong>)</span>
      `;
      logContainer.appendChild(item);
    });
  }
}

// 11. 메인 홈 화면으로 가기
function showHomeView() {
  state.currentView = 'home';
  
  document.getElementById('learn-view').style.display = 'none';
  document.getElementById('quiz-view').style.display = 'none';
  document.getElementById('result-view').style.display = 'none';
  document.getElementById('home-view').style.display = 'flex';
  
  // 버튼 리셋
  document.getElementById('btn-mode-learn').className = 'btn btn-yellow';
  document.getElementById('btn-mode-quiz').className = 'btn btn-yellow';
  
  MascotController.setNormal();
}

// 12. 초기화 및 이벤트 리스너 설정
document.addEventListener('DOMContentLoaded', () => {
  confetti = new ConfettiEffect();
  
  // 오디오 활성화용 바디 터치/클릭 트리거
  document.body.addEventListener('click', () => {
    initAudio();
  }, { once: true });
  
  // 12-1. 단 카드 생성 (2단~9단)
  const danGrid = document.getElementById('dan-cards-grid');
  danGrid.innerHTML = '';
  
  for (let i = 2; i <= 9; i++) {
    const card = document.createElement('div');
    card.className = `dan-card dan-${i}`;
    card.innerHTML = `
      <span class="dan-number">${i}</span>
      <span class="dan-label">${i}단 공부하기</span>
    `;
    
    card.addEventListener('click', () => {
      SoundManager.levelUp();
      showLearnView(i);
    });
    
    danGrid.appendChild(card);
  }
  
  // 12-2. 상단 네비게이션 및 메뉴 버튼 바인딩
  document.getElementById('btn-logo').addEventListener('click', () => {
    SoundManager.click();
    showHomeView();
  });
  
  document.getElementById('btn-mode-learn').addEventListener('click', () => {
    SoundManager.click();
    showLearnView(state.selectedDan);
  });
  
  document.getElementById('btn-mode-quiz').addEventListener('click', () => {
    SoundManager.click();
    showQuizView('all');
  });
  
  // 12-3. 사운드 온/오프 버튼 토글
  const audioBtn = document.getElementById('btn-toggle-sound');
  audioBtn.addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    audioBtn.className = `btn btn-audio ${state.soundEnabled ? 'active' : ''}`;
    audioBtn.innerHTML = state.soundEnabled ? '🔊' : '🔇';
    if (state.soundEnabled) {
      initAudio();
      SoundManager.click();
    }
  });
  
  // 12-4. 학습 화면 하단 "퀴즈 도전" 버튼
  document.getElementById('btn-go-quiz-from-learn').addEventListener('click', () => {
    SoundManager.levelUp();
    showQuizView(state.selectedDan);
  });
  
  // 12-5. 결과 화면 버튼들
  document.getElementById('btn-restart-quiz').addEventListener('click', () => {
    SoundManager.levelUp();
    showQuizView(state.quizMode);
  });
  
  document.getElementById('btn-go-home').addEventListener('click', () => {
    SoundManager.click();
    showHomeView();
  });
  
  // 12-6. 퀴즈선택(퀴즈 팝업이나 설정 없이 홈의 대시보드 퀴즈버튼)
  document.getElementById('btn-home-start-quiz').addEventListener('click', () => {
    SoundManager.levelUp();
    showQuizView('all');
  });
  
  // 초기 뷰 설정
  showHomeView();
});
