// ==========================================
// 森林合成大逃杀 - 核心游戏脚本
// ==========================================

// --- 声音合成器 (Web Audio API) ---
class SoundSynth {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.bgmOscs = [];
    this.bgmGain = null;
    this.pulseInterval = null;
    this.chasePulsing = false;
  }

  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.enabled = true;
      this.setupBGM();
    } catch (e) {
      console.warn("Web Audio API is not supported in this browser.", e);
    }
  }

  toggle() {
    this.init();
    if (!this.ctx) return false;
    
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    
    this.enabled = !this.enabled;
    if (this.enabled) {
      this.setupBGM();
      this.playBGM();
    } else {
      this.stopBGM();
      this.stopChasePulse();
    }
    return this.enabled;
  }

  setupBGM() {
    if (!this.ctx || this.bgmGain) return;
    this.bgmGain = this.ctx.createGain();
    this.bgmGain.gain.setValueAtTime(0.08, this.ctx.currentTime); // 低音量背景音乐
    this.bgmGain.connect(this.ctx.destination);
  }

  playBGM() {
    if (!this.enabled || !this.ctx) return;
    this.stopBGM(); // 清除可能存在的旧音源

    // 合成神秘森林的低频氛围垫乐 (Ambient Pad)
    // 两个低频三角波，产生慢速相干干涉，模拟微风与神秘感
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();

    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(65.41, this.ctx.currentTime); // C2

    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(98.00, this.ctx.currentTime); // G2

    lfo.frequency.setValueAtTime(0.1, this.ctx.currentTime); // 0.1Hz 极慢律动
    lfoGain.gain.setValueAtTime(0.02, this.ctx.currentTime);

    // 连接
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency); // 用LFO微调音高产生飘忽感
    
    osc1.connect(this.bgmGain);
    osc2.connect(this.bgmGain);

    osc1.start();
    osc2.start();
    lfo.start();

    this.bgmOscs = [osc1, osc2, lfo];
  }

  stopBGM() {
    this.bgmOscs.forEach(osc => {
      try { osc.stop(); } catch(e) {}
    });
    this.bgmOscs = [];
  }

  // 吃食音效：短促的向上滑音，类似 Pop/Crunch
  playEatSound() {
    if (!this.enabled || !this.ctx) return;
    
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.exponentialRampToValueAtTime(800, now + 0.12);

    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.13);
  }

  // 进化音效：明亮昂扬的上升和弦 sweep
  playEvolveSound() {
    if (!this.enabled || !this.ctx) return;
    
    const now = this.ctx.currentTime;
    const notes = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50]; // C大调和弦上升
    
    notes.forEach((freq, idx) => {
      const delay = idx * 0.08;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + delay);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.5, now + delay + 0.3);
      
      gain.gain.setValueAtTime(0, now + delay);
      gain.gain.linearRampToValueAtTime(0.08, now + delay + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.3);
      
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      
      osc.start(now + delay);
      osc.stop(now + delay + 0.32);
    });
  }

  // 危机警报音效：脉冲心跳声
  startChasePulse() {
    if (!this.enabled || !this.ctx || this.chasePulsing) return;
    this.chasePulsing = true;
    
    const pulse = () => {
      if (!this.chasePulsing || !this.enabled) return;
      const now = this.ctx.currentTime;
      
      // 双重“砰砰”心跳
      [0, 0.25].forEach(delay => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(90, now + delay);
        osc.frequency.exponentialRampToValueAtTime(30, now + delay + 0.2);
        
        gain.gain.setValueAtTime(0.25, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.01, now + delay + 0.25);
        
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        
        osc.start(now + delay);
        osc.stop(now + delay + 0.26);
      });
      
      this.pulseInterval = setTimeout(pulse, 900); // 每0.9秒一次心跳
    };
    pulse();
  }

  stopChasePulse() {
    this.chasePulsing = false;
    if (this.pulseInterval) {
      clearTimeout(this.pulseInterval);
      this.pulseInterval = null;
    }
  }

  // 游戏结束音效：缓慢下坠音
  playGameOverSound() {
    if (!this.enabled || !this.ctx) return;
    
    this.stopChasePulse();
    const now = this.ctx.currentTime;
    
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.linearRampToValueAtTime(50, now + 1.2);
    
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
    
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    
    osc.start(now);
  }

  // 受击音效：低沉的噪音与低频下行冲量
  playHitSound() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.linearRampToValueAtTime(40, now + 0.25);
    
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
    
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    
    osc.start(now);
    osc.stop(now + 0.26);
  }

  // 退化音效：下行滑音
  playDeEvolveSound() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 392.00, 329.63, 261.63]; // 下降音阶
    
    notes.forEach((freq, idx) => {
      const delay = idx * 0.12;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + delay);
      osc.frequency.linearRampToValueAtTime(freq * 0.5, now + delay + 0.25);
      
      gain.gain.setValueAtTime(0, now + delay);
      gain.gain.linearRampToValueAtTime(0.12, now + delay + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.25);
      
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      
      osc.start(now + delay);
      osc.stop(now + delay + 0.27);
    });
  }
}

const sounds = new SoundSynth();

// --- 游戏进化配置表 (所选 Option C: 混合设定，现实动物 + 元素魔法) ---
const EVOLUTION_TIERS = [
  {
    level: 1,
    name: "雷光兔",
    minCP: 10,
    nextCP: 100,
    color: "#00f3ff",
    speed: 1.7,
    radius: 20,
    draw: (ctx, x, y, size, angle, time) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      
      // 呼吸伸缩缩放
      const scaleY = 1 + Math.sin(time * 0.15) * 0.05;
      const scaleX = 1 - Math.sin(time * 0.15) * 0.03;
      ctx.scale(scaleX, scaleY);

      // 雷电兔子耳朵
      ctx.fillStyle = "#00f3ff";
      ctx.shadowBlur = 10;
      ctx.shadowColor = "#00f3ff";
      
      ctx.beginPath();
      ctx.ellipse(-6, -size * 0.8, 4, size * 0.6, -0.15, 0, Math.PI * 2);
      ctx.ellipse(6, -size * 0.8, 4, size * 0.6, 0.15, 0, Math.PI * 2);
      ctx.fill();
      
      // 耳朵内侧 (粉/浅蓝)
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.ellipse(-6, -size * 0.8, 2, size * 0.45, -0.15, 0, Math.PI * 2);
      ctx.ellipse(6, -size * 0.8, 2, size * 0.45, 0.15, 0, Math.PI * 2);
      ctx.fill();

      // 圆润的身体
      ctx.fillStyle = "#1b2c4e";
      ctx.strokeStyle = "#00f3ff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, size, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 电眼
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(-size * 0.35, -size * 0.15, 3.5, 0, Math.PI * 2);
      ctx.arc(size * 0.35, -size * 0.15, 3.5, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.fillStyle = "#00f3ff";
      ctx.beginPath();
      ctx.arc(-size * 0.35, -size * 0.15, 1.5, 0, Math.PI * 2);
      ctx.arc(size * 0.35, -size * 0.15, 1.5, 0, Math.PI * 2);
      ctx.fill();

      // 脸颊腮红
      ctx.fillStyle = "rgba(0, 243, 255, 0.4)";
      ctx.beginPath();
      ctx.arc(-size * 0.5, size * 0.15, 3, 0, Math.PI * 2);
      ctx.arc(size * 0.5, size * 0.15, 3, 0, Math.PI * 2);
      ctx.fill();

      // 小爪子
      ctx.fillStyle = "#1b2c4e";
      ctx.beginPath();
      ctx.arc(-size * 0.4, size * 0.9, 4, 0, Math.PI * 2);
      ctx.arc(size * 0.4, size * 0.9, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }
  },
  {
    level: 2,
    name: "烈焰狐",
    minCP: 100,
    nextCP: 300,
    color: "#ff6600",
    speed: 1.5,
    radius: 24,
    draw: (ctx, x, y, size, angle, time) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      
      ctx.shadowBlur = 12;
      ctx.shadowColor = "#ff6600";

      // 尖尖的狐狸耳朵
      ctx.fillStyle = "#ff6600";
      ctx.beginPath();
      ctx.moveTo(-size * 0.7, -size * 0.4);
      ctx.lineTo(-size * 0.4, -size * 1.2);
      ctx.lineTo(-size * 0.1, -size * 0.6);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(size * 0.7, -size * 0.4);
      ctx.lineTo(size * 0.4, -size * 1.2);
      ctx.lineTo(size * 0.1, -size * 0.6);
      ctx.fill();

      // 狐狸身体 (倒三角头型+身子)
      ctx.fillStyle = "#2d1612";
      ctx.strokeStyle = "#ff6600";
      ctx.lineWidth = 2.5;
      
      ctx.beginPath();
      ctx.arc(0, 0, size, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 脸部狐纹 (白毛面罩)
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(-size * 0.9, -size * 0.1);
      ctx.quadraticCurveTo(-size * 0.3, size * 0.3, 0, size * 0.95);
      ctx.quadraticCurveTo(size * 0.3, size * 0.3, size * 0.9, -size * 0.1);
      ctx.quadraticCurveTo(size * 0.5, -size * 0.2, 0, 0);
      ctx.quadraticCurveTo(-size * 0.5, -size * 0.2, -size * 0.9, -size * 0.1);
      ctx.fill();

      // 魅惑红眼
      ctx.fillStyle = "#ff3333";
      ctx.beginPath();
      ctx.ellipse(-size * 0.3, -size * 0.1, 4, 2, -0.2, 0, Math.PI * 2);
      ctx.ellipse(size * 0.3, -size * 0.1, 4, 2, 0.2, 0, Math.PI * 2);
      ctx.fill();

      // 狐狸尖鼻子
      ctx.fillStyle = "#000";
      ctx.beginPath();
      ctx.arc(0, size * 0.8, 3, 0, Math.PI * 2);
      ctx.fill();

      // 火焰大尾巴 (在后方摇摆)
      ctx.restore();
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle + Math.sin(time * 0.12) * 0.25); // 尾巴摆动
      
      ctx.fillStyle = "#ff6600";
      ctx.shadowBlur = 15;
      ctx.shadowColor = "#ff3300";
      ctx.beginPath();
      ctx.moveTo(0, size * 0.6);
      ctx.quadraticCurveTo(-size * 0.8, size * 1.5, 0, size * 2.2);
      ctx.quadraticCurveTo(size * 0.8, size * 1.5, 0, size * 0.6);
      ctx.fill();

      ctx.fillStyle = "#ffcc00"; // 尾尖金黄
      ctx.beginPath();
      ctx.moveTo(0, size * 1.6);
      ctx.quadraticCurveTo(-size * 0.4, size * 1.9, 0, size * 2.2);
      ctx.quadraticCurveTo(size * 0.4, size * 1.9, 0, size * 1.6);
      ctx.fill();

      ctx.restore();
    }
  },
  {
    level: 3,
    name: "霜冻狼",
    minCP: 300,
    nextCP: 600,
    color: "#00a2ff",
    speed: 1.4,
    radius: 28,
    draw: (ctx, x, y, size, angle, time) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      
      ctx.shadowBlur = 15;
      ctx.shadowColor = "#00a2ff";

      // 冰狼尖耳朵
      ctx.fillStyle = "#00a2ff";
      ctx.beginPath();
      ctx.moveTo(-size * 0.6, -size * 0.5);
      ctx.lineTo(-size * 0.45, -size * 1.3);
      ctx.lineTo(-size * 0.1, -size * 0.6);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(size * 0.6, -size * 0.5);
      ctx.lineTo(size * 0.45, -size * 1.3);
      ctx.lineTo(size * 0.1, -size * 0.6);
      ctx.fill();

      // 狼面具及身躯
      ctx.fillStyle = "#101f35";
      ctx.strokeStyle = "#00a2ff";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, size, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 额头冰霜印记
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.7);
      ctx.lineTo(-size * 0.15, -size * 0.3);
      ctx.lineTo(0, -size * 0.1);
      ctx.lineTo(size * 0.15, -size * 0.3);
      ctx.closePath();
      ctx.fill();

      // 冷酷冰蓝色眼睛
      ctx.fillStyle = "#aae5ff";
      ctx.beginPath();
      // 斜眼
      ctx.moveTo(-size * 0.45, -size * 0.15);
      ctx.lineTo(-size * 0.15, -size * 0.05);
      ctx.lineTo(-size * 0.25, -size * 0.25);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(size * 0.45, -size * 0.15);
      ctx.lineTo(size * 0.15, -size * 0.05);
      ctx.lineTo(size * 0.25, -size * 0.25);
      ctx.fill();

      // 嘴部凶猛轮廓
      ctx.strokeStyle = "#00a2ff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-size * 0.2, size * 0.4);
      ctx.quadraticCurveTo(0, size * 0.7, size * 0.2, size * 0.4);
      ctx.stroke();

      ctx.restore();
    }
  },
  {
    level: 4,
    name: "飓风鹰",
    minCP: 600,
    nextCP: 1000,
    color: "#ffcc00",
    speed: 1.5,
    radius: 32,
    draw: (ctx, x, y, size, angle, time) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      
      ctx.shadowBlur = 18;
      ctx.shadowColor = "#ffcc00";

      // 展翅飞翔动效 (左右翅膀周期缩放)
      const flap = Math.sin(time * 0.2) * 0.3;

      // 左翅膀
      ctx.fillStyle = "rgba(255, 204, 0, 0.85)";
      ctx.beginPath();
      ctx.moveTo(-size * 0.5, 0);
      ctx.quadraticCurveTo(-size * 2.2, -size * (1 + flap), -size * 1.8, size * 0.5);
      ctx.quadraticCurveTo(-size * 0.8, size * 0.8, -size * 0.5, 0);
      ctx.fill();

      // 右翅膀
      ctx.beginPath();
      ctx.moveTo(size * 0.5, 0);
      ctx.quadraticCurveTo(size * 2.2, -size * (1 + flap), size * 1.8, size * 0.5);
      ctx.quadraticCurveTo(size * 0.8, size * 0.8, size * 0.5, 0);
      ctx.fill();

      // 鹰羽毛鹰身
      ctx.fillStyle = "#332610";
      ctx.strokeStyle = "#ffcc00";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, size * 0.8, size, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 锐利眼神
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(-size * 0.3, -size * 0.3, 5, 0, Math.PI * 2);
      ctx.arc(size * 0.3, -size * 0.3, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#000000";
      ctx.beginPath();
      ctx.arc(-size * 0.33, -size * 0.3, 2.5, 0, Math.PI * 2);
      ctx.arc(size * 0.27, -size * 0.3, 2.5, 0, Math.PI * 2);
      ctx.fill();

      // 锋利的黄金鹰喙 (向前突出的三角形)
      ctx.fillStyle = "#ffaa00";
      ctx.beginPath();
      ctx.moveTo(0, size * 0.95);
      ctx.lineTo(-size * 0.25, size * 0.4);
      ctx.lineTo(size * 0.25, size * 0.4);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }
  },
  {
    level: 5,
    name: "狂暴晶熊",
    minCP: 1000,
    nextCP: 1800,
    color: "#cc33ff",
    speed: 1.2,
    radius: 36,
    draw: (ctx, x, y, size, angle, time) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      
      ctx.shadowBlur = 22;
      ctx.shadowColor = "#cc33ff";

      // 晶石耳
      ctx.fillStyle = "#cc33ff";
      ctx.beginPath();
      ctx.arc(-size * 0.6, -size * 0.7, size * 0.3, 0, Math.PI * 2);
      ctx.arc(size * 0.6, -size * 0.7, size * 0.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(-size * 0.6, -size * 0.7, size * 0.15, 0, Math.PI * 2);
      ctx.arc(size * 0.6, -size * 0.7, size * 0.15, 0, Math.PI * 2);
      ctx.fill();

      // 庞大的身躯
      ctx.fillStyle = "#22112e";
      ctx.strokeStyle = "#cc33ff";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, size, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 肩膀上的发光紫色晶体
      ctx.fillStyle = "#cc33ff";
      ctx.beginPath();
      // 左晶体
      ctx.moveTo(-size * 0.9, -size * 0.2);
      ctx.lineTo(-size * 1.2, -size * 0.4);
      ctx.lineTo(-size * 1.0, -size * 0.6);
      ctx.lineTo(-size * 0.8, -size * 0.4);
      ctx.closePath();
      // 右晶体
      ctx.moveTo(size * 0.9, -size * 0.2);
      ctx.lineTo(size * 1.2, -size * 0.4);
      ctx.lineTo(size * 1.0, -size * 0.6);
      ctx.lineTo(size * 0.8, -size * 0.4);
      ctx.closePath();
      ctx.fill();

      // 熊面部的白色疤痕或涂腾，增加野性
      ctx.strokeStyle = "rgba(255, 255, 255, 0.4)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-size * 0.4, -size * 0.3);
      ctx.lineTo(-size * 0.1, -size * 0.5);
      ctx.stroke();

      // 狂暴红眼
      ctx.fillStyle = "#ff0066";
      ctx.beginPath();
      ctx.arc(-size * 0.3, -size * 0.2, 5, 0, Math.PI * 2);
      ctx.arc(size * 0.3, -size * 0.2, 5, 0, Math.PI * 2);
      ctx.fill();
      
      // 白眼珠
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(-size * 0.28, -size * 0.22, 1.5, 0, Math.PI * 2);
      ctx.arc(size * 0.32, -size * 0.22, 1.5, 0, Math.PI * 2);
      ctx.fill();

      // 熊鼻子嘴
      ctx.fillStyle = "#cc33ff";
      ctx.beginPath();
      ctx.ellipse(0, size * 0.2, size * 0.25, size * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#000";
      ctx.beginPath();
      ctx.arc(0, size * 0.12, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  },
  {
    level: 6,
    name: "吞天幻龙",
    minCP: 1800,
    nextCP: 999999, // 终极形态，不再进化
    color: "#ff33ff",
    speed: 1.3,
    radius: 40,
    draw: (ctx, x, y, size, angle, time) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      
      // 终极龙形态，霓虹幻彩流光 glow
      const hue = (time * 1.5) % 360;
      const rainbow = `hsla(${hue}, 100%, 60%, 1)`;
      
      ctx.shadowBlur = 25;
      ctx.shadowColor = rainbow;

      // 龙犄角
      ctx.strokeStyle = rainbow;
      ctx.lineWidth = 4;
      ctx.beginPath();
      // 左角
      ctx.moveTo(-size * 0.3, -size * 0.8);
      ctx.quadraticCurveTo(-size * 0.7, -size * 1.5, -size * 0.5, -size * 1.8);
      ctx.moveTo(-size * 0.5, -size * 1.2);
      ctx.lineTo(-size * 0.8, -size * 1.3);
      // 右角
      ctx.moveTo(size * 0.3, -size * 0.8);
      ctx.quadraticCurveTo(size * 0.7, -size * 1.5, size * 0.5, -size * 1.8);
      ctx.moveTo(size * 0.5, -size * 1.2);
      ctx.lineTo(size * 0.8, -size * 1.3);
      ctx.stroke();

      // 龙头本体
      ctx.fillStyle = "#12051a";
      ctx.strokeStyle = rainbow;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, size, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 龙之威严神眼
      ctx.fillStyle = rainbow;
      ctx.beginPath();
      ctx.ellipse(-size * 0.35, -size * 0.2, 8, 4, -0.2, 0, Math.PI * 2);
      ctx.ellipse(size * 0.35, -size * 0.2, 8, 4, 0.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.ellipse(-size * 0.35, -size * 0.2, 3, 1.5, -0.2, 0, Math.PI * 2);
      ctx.ellipse(size * 0.35, -size * 0.2, 3, 1.5, 0.2, 0, Math.PI * 2);
      ctx.fill();

      // 金色龙须 (飘逸的胡须)
      const whiskerX = Math.sin(time * 0.1) * 6;
      ctx.strokeStyle = "#ffdd00";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-size * 0.4, size * 0.4);
      ctx.bezierCurveTo(-size * 1.2, size * 0.7, -size * 1.4 + whiskerX, size * 1.3, -size * 1.8 + whiskerX, size * 1.6);
      ctx.moveTo(size * 0.4, size * 0.4);
      ctx.bezierCurveTo(size * 1.2, size * 0.7, size * 1.4 - whiskerX, size * 1.3, size * 1.8 - whiskerX, size * 1.6);
      ctx.stroke();

      ctx.restore();
    }
  }
];

// --- 性能优化工具函数 ---

const Utils = {
  distSq(x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    return dx * dx + dy * dy;
  },
  
  dist(x1, y1, x2, y2) {
    return Math.sqrt(this.distSq(x1, y1, x2, y2));
  },
  
  normalize(vx, vy) {
    const len = Math.sqrt(vx * vx + vy * vy);
    if (len === 0) return { x: 0, y: 0 };
    return { x: vx / len, y: vy / len };
  },
  
  lerp(a, b, t) {
    return a + (b - a) * t;
  },
  
  clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }
};

// 辅助方法：通过 CP 获取进化形态配置 (带缓存优化)
const tierCache = new Map();
function getTierByCP(cp) {
  const cpFloor = Math.floor(cp);
  if (tierCache.has(cpFloor)) {
    return tierCache.get(cpFloor);
  }
  
  for (let i = EVOLUTION_TIERS.length - 1; i >= 0; i--) {
    if (cp >= EVOLUTION_TIERS[i].minCP) {
      tierCache.set(cpFloor, EVOLUTION_TIERS[i]);
      return EVOLUTION_TIERS[i];
    }
  }
  
  tierCache.set(cpFloor, EVOLUTION_TIERS[0]);
  return EVOLUTION_TIERS[0];
}

function clearTierCache() {
  tierCache.clear();
}


// --- 核心实体类 ---

// 1. 发光能量果实
class Food {
  constructor(x, y, type = 0) {
    this.x = x;
    this.y = y;
    this.type = type; // 0: 普通过实, 1: 稀有果实, 2: 黄金果实
    
    // 不同果实加成
    if (this.type === 2) {
      this.cpVal = 6;
      this.radius = 8;
      this.color = "#ffcc00";
    } else if (this.type === 1) {
      this.cpVal = 3;
      this.radius = 6;
      this.color = "#ff33cc";
    } else {
      this.cpVal = 1;
      this.radius = 4;
      this.color = "#00ffcc";
    }
    
    this.pulseSeed = Math.random() * 100;
  }

  update(time) {
    // 果实轻微的浮动或脉冲效果
    this.currentRadius = this.radius + Math.sin(time * 0.08 + this.pulseSeed) * 1.5;
  }

  draw(ctx, camera) {
    const rx = this.x - camera.x;
    const ry = this.y - camera.y;

    ctx.save();
    ctx.beginPath();
    ctx.arc(rx, ry, this.currentRadius, 0, Math.PI * 2);
    ctx.fillStyle = this.color;
    ctx.shadowBlur = 10;
    ctx.shadowColor = this.color;
    ctx.fill();
    ctx.restore();
  }
}

// 2. 粒子类 (尾迹/吃食爆炸/升级特效)
class Particle {
  constructor(x, y, color, vx, vy, life, size, gravity = 0) {
    this.x = x;
    this.y = y;
    this.color = color;
    this.vx = vx;
    this.vy = vy;
    this.maxLife = life;
    this.life = life;
    this.size = size;
    this.gravity = gravity;
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.vy += this.gravity;
    this.life--;
  }

  draw(ctx, camera) {
    const rx = this.x - camera.x;
    const ry = this.y - camera.y;
    const alpha = this.life / this.maxLife;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(rx, ry, this.size, 0, Math.PI * 2);
    ctx.fillStyle = this.color;
    ctx.shadowBlur = 8;
    ctx.shadowColor = this.color;
    ctx.fill();
    ctx.restore();
  }
}

// 3. 树木与灌木丛
class Obstacle {
  constructor(x, y, isBush = false) {
    this.x = x;
    this.y = y;
    this.isBush = isBush;
    this.radius = isBush ? 65 : 75; // 灌木丛较小，大树较大
    this.opacity = 1.0;
  }

  update(player) {
    // 遮挡半透明机制：当玩家处于大树/灌木后面时，它会渐变透明，方便玩家看清自己
    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    
    if (dist < this.radius + 20) {
      this.opacity = Math.max(0.25, this.opacity - 0.08); // 快速渐变半透明
    } else {
      this.opacity = Math.min(1.0, this.opacity + 0.05); // 缓慢回复不透明
    }
  }

  draw(ctx, camera) {
    const rx = this.x - camera.x;
    const ry = this.y - camera.y;

    ctx.save();
    ctx.globalAlpha = this.opacity;

    if (this.isBush) {
      // 灌木丛：神秘荧光绿团，层叠半透明
      ctx.shadowBlur = 12;
      ctx.shadowColor = "#33cc66";
      ctx.fillStyle = "rgba(10, 48, 25, 0.8)";
      ctx.strokeStyle = "#33cc66";
      ctx.lineWidth = 3;
      
      // 画一朵云雾状的多圆灌木
      ctx.beginPath();
      ctx.arc(rx - 15, ry - 10, 35, 0, Math.PI * 2);
      ctx.arc(rx + 15, ry - 10, 35, 0, Math.PI * 2);
      ctx.arc(rx, ry + 15, 38, 0, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 内部叶子纹理
      ctx.fillStyle = "rgba(51, 204, 102, 0.25)";
      ctx.beginPath();
      ctx.arc(rx - 10, ry - 5, 20, 0, Math.PI * 2);
      ctx.arc(rx + 10, ry - 5, 20, 0, Math.PI * 2);
      ctx.arc(rx, ry + 10, 22, 0, Math.PI * 2);
      ctx.fill();

    } else {
      // 树木：深紫红荧光古树
      ctx.shadowBlur = 15;
      ctx.shadowColor = "#cc3366";
      
      // 树冠层叠
      ctx.fillStyle = "rgba(45, 12, 28, 0.9)";
      ctx.strokeStyle = "#cc3366";
      ctx.lineWidth = 3.5;

      ctx.beginPath();
      ctx.arc(rx, ry, this.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 树木的年轮核 (树心)
      ctx.fillStyle = "rgba(255, 51, 102, 0.2)";
      ctx.beginPath();
      ctx.arc(rx, ry, this.radius * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }
}

// 4. 玩家角色类
class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    
    this.cp = 10; // 起始战力
    this.tier = getTierByCP(this.cp);
    this.level = this.tier.level;
    this.angle = 0; // 朝向角
    this.size = this.tier.radius;
    this.targetSize = this.size;

    this.inBush = false; // 是否在灌木中隐藏
    this.trailTimer = 0;

    // 吞天幻龙专属磁铁拖拽的果实缓存
    this.attractedFoods = [];
  }

  update(joystickInput, keyboardInput, mapWidth, mapHeight, obstacles) {
    this.tier = getTierByCP(this.cp);
    
    // 如果进化级别升级，触发进化音效
    if (this.tier.level > this.level) {
      this.level = this.tier.level;
      triggerEvolution(this.tier.name);
    }
    
    // 战力数值增大，体积平滑变大 (收紧尺寸上限，贴近角色基础级)
    const baseRadius = this.tier.radius;
    const cpFactor = Math.min(1.35, 1 + (this.cp - this.tier.minCP) / (this.tier.nextCP - this.tier.minCP || 1) * 0.35);
    this.targetSize = baseRadius * cpFactor;
    this.size += (this.targetSize - this.size) * 0.1;

    // 移动逻辑融合（摇杆优先，键盘次之）
    let moveX = 0;
    let moveY = 0;
    let isMoving = false;

    if (Math.abs(joystickInput.x) > 0.05 || Math.abs(joystickInput.y) > 0.05) {
      moveX = joystickInput.x;
      moveY = joystickInput.y;
      isMoving = true;
    } else {
      if (keyboardInput.w) moveY = -1;
      if (keyboardInput.s) moveY = 1;
      if (keyboardInput.a) moveX = -1;
      if (keyboardInput.d) moveX = 1;
      
      // 归一化键盘移动向量
      if (moveX !== 0 || moveY !== 0) {
        const len = Math.sqrt(moveX * moveX + moveY * moveY);
        moveX /= len;
        moveY /= len;
        isMoving = true;
      }
    }

    if (isMoving) {
      const speed = this.tier.speed;
      this.vx += (moveX * speed - this.vx) * 0.05; // 进一步下调响应速度以整体放缓
      this.vy += (moveY * speed - this.vy) * 0.05;
      
      // 更新朝向角度
      this.angle = Math.atan2(this.vy, this.vx);
    } else {
      // 摩擦力减速 (收紧惯性滑行)
      this.vx *= 0.85;
      this.vy *= 0.85;
    }

    // 地图边界限制
    this.x = Math.max(this.size, Math.min(mapWidth - this.size, this.x + this.vx));
    this.y = Math.max(this.size, Math.min(mapHeight - this.size, this.y + this.vy));

    // 树木物理碰撞碰撞 (大树不可穿过，灌木可以穿过)
    obstacles.forEach(obs => {
      if (!obs.isBush) {
        const dx = this.x - obs.x;
        const dy = this.y - obs.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const minDist = this.size + obs.radius * 0.6; // 稍微允许穿入一点点树冠
        if (dist < minDist) {
          // 弹性推开
          const pushX = (dx / dist) * (minDist - dist);
          const pushY = (dy / dist) * (minDist - dist);
          this.x += pushX;
          this.y += pushY;
        }
      }
    });

    // 判定是否处于灌木丛中
    this.inBush = false;
    for (let obs of obstacles) {
      if (obs.isBush) {
        const dx = this.x - obs.x;
        const dy = this.y - obs.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        // 如果玩家中心点大部分处于灌木丛里
        if (dist < obs.radius * 0.85) {
          this.inBush = true;
          break;
        }
      }
    }

    // 产生尾迹粒子特效
    this.trailTimer++;
    if (isMoving && this.trailTimer % 4 === 0 && particles.length < MAX_PARTICLES) {
      const angleOpposite = this.angle + Math.PI + (Math.random() - 0.5) * 0.5;
      const trailSpeed = 1 + Math.random() * 2;
      const px = this.x - Math.cos(this.angle) * this.size * 0.7;
      const py = this.y - Math.sin(this.angle) * this.size * 0.7;
      const pvx = Math.cos(angleOpposite) * trailSpeed;
      const pvy = Math.sin(angleOpposite) * trailSpeed;
      
      particles.push(new Particle(
        px, py, 
        this.tier.color, 
        pvx, pvy, 
        15 + Math.random() * 15, 
        2 + Math.random() * 3
      ));
    }
  }

  draw(ctx, camera, time) {
    // 受击无敌状态闪烁
    if (playerHitCooldown > 0 && Math.floor(time / 4) % 2 === 0) {
      return;
    }

    const rx = this.x - camera.x;
    const ry = this.y - camera.y;

    // 被灌木遮蔽时，角色虚化半透明
    if (this.inBush) {
      ctx.save();
      ctx.globalAlpha = 0.55;
    }
    
    // 使用屏幕坐标 rx, ry 绘制，修复画面与碰撞分离的严重渲染偏差
    this.tier.draw(ctx, rx, ry, this.size, this.angle, time);
    
    if (this.inBush) {
      ctx.restore();
    }

    // 绘制玩家名字和战力 (HUD在角色头顶)
    ctx.save();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 12px Noto Sans SC";
    ctx.textAlign = "center";
    ctx.shadowBlur = 4;
    ctx.shadowColor = "#000";
    ctx.fillText(`${this.tier.name} (你)`, rx, ry - this.size - 12);
    ctx.fillStyle = this.tier.color;
    ctx.fillText(`CP: ${Math.floor(this.cp)}`, rx, ry - this.size - 2);
    ctx.restore();
  }
}

// 5. AI 动物类 (NPC)
class Animal {
  constructor(id, x, y, cp, isAI = true) {
    this.id = id;
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.cp = cp;
    this.isAI = isAI;

    this.tier = getTierByCP(this.cp);
    this.size = this.tier.radius;
    this.angle = Math.random() * Math.PI * 2;
    this.time = Math.random() * 1000;
    
    // AI 状态机
    this.state = "WANDER"; // WANDER, CHASE, FLEE
    this.target = null; // 追杀或逃跑的目标
    this.wanderTimer = 0;
    this.wanderDest = { x: this.x, y: this.y };
    this.chaseTimer = 0; // 追杀无果计时器
    this.inBush = false;

    // 雷龙专属分身 segment (供6级龙使用)
    this.segments = [];
  }

  update(player, foods, allAnimals, mapWidth, mapHeight, obstacles) {
    this.time++;
    this.tier = getTierByCP(this.cp);
    
    // 平滑缩放 (收紧尺寸上限，贴近角色基础级)
    const baseRadius = this.tier.radius;
    const cpFactor = Math.min(1.35, 1 + (this.cp - this.tier.minCP) / (this.tier.nextCP - this.tier.minCP || 1) * 0.35);
    const targetSize = baseRadius * cpFactor;
    this.size += (targetSize - this.size) * 0.1;

    // 龙的身体关节更新
    if (this.tier.level === 6) {
      this.segments.unshift({ x: this.x, y: this.y });
      if (this.segments.length > 12) {
        this.segments.pop();
      }
    } else {
      this.segments = [];
    }

    // 1. 判断自己是否在灌木丛中
    this.inBush = false;
    for (let obs of obstacles) {
      if (obs.isBush) {
        const dx = this.x - obs.x;
        const dy = this.y - obs.y;
        if (Math.sqrt(dx*dx + dy*dy) < obs.radius * 0.8) {
          this.inBush = true;
          break;
        }
      }
    }

    // 2. 行为决策逻辑 (AI 状态机)
    let moveTarget = null;
    let alertSpeedMultiplier = 1.0;

    // 检测天敌与猎物
    let closestPrey = null;
    let closestPreyDist = 9999;
    let closestThreat = null;
    let closestThreatDist = 9999;

    // (A) 侦测玩家 (如果玩家躲在灌木丛且AI不在同一个灌木丛，则无视玩家)
    const canSeePlayer = !(player.inBush && (!this.inBush || Math.sqrt((player.x - this.x)**2 + (player.y - this.y)**2) > 130));
    if (canSeePlayer) {
      const dx = player.x - this.x;
      const dy = player.y - this.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      // 视野范围 350px
      if (dist < 350) {
        if (this.cp > player.cp) {
          closestThreat = player;
          closestThreatDist = dist;
        } else if (this.cp < player.cp) {
          closestPrey = player;
          closestPreyDist = dist;
        }
      }
    }

    // (B) 侦测其他 AI (AI 之间竞争)
    allAnimals.forEach(other => {
      if (other.id === this.id) return;
      
      const dx = other.x - this.x;
      const dy = other.y - this.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      // AI 对其他 AI 的感知范围 280px
      if (dist < 280) {
        if (this.cp > other.cp) {
          // 对手是猎物
          if (dist < closestPreyDist) {
            closestPrey = other;
            closestPreyDist = dist;
          }
        } else if (this.cp < other.cp) {
          // 对手是天敌
          if (dist < closestThreatDist) {
            closestThreat = other;
            closestThreatDist = dist;
          }
        }
      }
    });

    // (C) 寻找最近的发光果实
    let closestFood = null;
    let closestFoodDist = 9999;
    foods.forEach(fd => {
      const dx = fd.x - this.x;
      const dy = fd.y - this.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 220 && dist < closestFoodDist) {
        closestFood = fd;
        closestFoodDist = dist;
      }
    });

    // 状态切换与目标锁定
    if (closestThreat) {
      // 判定：天敌来袭！进入 FLEE (逃跑) 状态
      this.state = "FLEE";
      this.target = closestThreat;
      alertSpeedMultiplier = 1.15; // 减缓逃跑加成
    } else if (closestPrey) {
      // 判定：发现弱小猎物！进入 CHASE (追击) 状态
      this.state = "CHASE";
      this.target = closestPrey;
      alertSpeedMultiplier = 1.12; // 减缓追击加成
    } else if (closestFood) {
      // 判定：看到食物，去吃食物
      this.state = "EAT";
      this.target = closestFood;
      alertSpeedMultiplier = 1.0;
    } else {
      // 判定：无所事事，随机游荡
      if (this.state !== "WANDER") {
        this.state = "WANDER";
        this.wanderTimer = 0;
      }
    }

    // 3. 执行移动转向
    if (this.state === "FLEE" && this.target) {
      // 背向天敌移动
      const dx = this.x - this.target.x;
      const dy = this.y - this.target.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > 0) {
        moveTarget = {
          x: this.x + (dx / dist) * 100,
          y: this.y + (dy / dist) * 100
        };
      }
    } else if ((this.state === "CHASE" || this.state === "EAT") && this.target) {
      // 指向猎物/食物移动
      moveTarget = { x: this.target.x, y: this.target.y };
    } else {
      // WANDER 逻辑
      this.wanderTimer--;
      if (this.wanderTimer <= 0 || Math.abs(this.x - this.wanderDest.x) < 20 && Math.abs(this.y - this.wanderDest.y) < 20) {
        // 在当前坐标周围随机选取目标
        const range = 200 + Math.random() * 300;
        const ang = Math.random() * Math.PI * 2;
        this.wanderDest = {
          x: Math.max(50, Math.min(mapWidth - 50, this.x + Math.cos(ang) * range)),
          y: Math.max(50, Math.min(mapHeight - 50, this.y + Math.sin(ang) * range))
        };
        this.wanderTimer = 180 + Math.random() * 120; // 3~5秒刷新一次
      }
      moveTarget = this.wanderDest;
    }

    // 执行平滑物理运动
    if (moveTarget) {
      const dx = moveTarget.x - this.x;
      const dy = moveTarget.y - this.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      
      if (dist > 5) {
        const speed = this.tier.speed * alertSpeedMultiplier;
        const tx = (dx / dist) * speed;
        const ty = (dy / dist) * speed;
        
        this.vx += (tx - this.vx) * 0.04; // 进一步降低NPC灵敏度以整体放缓
        this.vy += (ty - this.vy) * 0.04;
      }
    }

    this.x = Math.max(this.size, Math.min(mapWidth - this.size, this.x + this.vx));
    this.y = Math.max(this.size, Math.min(mapHeight - this.size, this.y + this.vy));
    this.angle = Math.atan2(this.vy, this.vx);

    // 树木物理阻力
    obstacles.forEach(obs => {
      if (!obs.isBush) {
        const dx = this.x - obs.x;
        const dy = this.y - obs.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const minDist = this.size + obs.radius * 0.65;
        if (dist < minDist) {
          const pushX = (dx / dist) * (minDist - dist);
          const pushY = (dy / dist) * (minDist - dist);
          this.x += pushX;
          this.y += pushY;
        }
      }
    });

    // 吞天幻龙专属：磁铁吸引发光能量
    if (this.tier.level === 6 && this.state !== "FLEE") {
      foods.forEach(fd => {
        const dx = fd.x - this.x;
        const dy = fd.y - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 150) {
          // 慢速吸向头部
          fd.x += (this.x - fd.x) * 0.15;
          fd.y += (this.y - fd.y) * 0.15;
        }
      });
    }

    // 产生尾迹粒子 (高等级或奔跑状态产生)
    if (Math.random() < 0.25 && (this.tier.level > 1 || alertSpeedMultiplier > 1.0) && particles.length < MAX_PARTICLES) {
      particles.push(new Particle(
        this.x, this.y, 
        this.tier.color, 
        -this.vx * 0.3, -this.vy * 0.3, 
        10 + Math.random() * 10, 
        2 + Math.random() * 2
      ));
    }
  }

  draw(ctx, camera) {
    const rx = this.x - camera.x;
    const ry = this.y - camera.y;

    // 1. 绘制底盘警告光环 (红圈天敌，绿圈猎物)
    const isThreat = this.cp > player.cp;
    ctx.save();
    ctx.strokeStyle = isThreat ? "rgba(255, 51, 85, 0.7)" : "rgba(51, 255, 153, 0.5)";
    ctx.lineWidth = 2;
    ctx.setLineDash(isThreat ? [4, 3] : []); // 天敌为脉冲虚线圈
    ctx.shadowBlur = 10;
    ctx.shadowColor = isThreat ? "#ff3355" : "#33ff99";
    
    ctx.beginPath();
    const ringRadius = this.size + 6 + (isThreat ? Math.sin(this.time * 0.15) * 2.5 : 0);
    ctx.arc(rx, ry, ringRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    if (this.inBush) {
      ctx.save();
      ctx.globalAlpha = 0.55;
    }

    // 6级龙的尾部蛇形分身渲染
    if (this.tier.level === 6 && this.segments.length > 0) {
      ctx.save();
      const hue = (this.time * 1.5) % 360;
      
      for (let i = this.segments.length - 1; i > 0; i -= 2) {
        const seg = this.segments[i];
        const srx = seg.x - camera.x;
        const sry = seg.y - camera.y;
        
        // 分身比例逐个缩小
        const segSize = this.size * (1 - (i / this.segments.length) * 0.7);
        const segRainbow = `hsla(${(hue + i * 15) % 360}, 100%, 65%, ${1 - i / this.segments.length})`;
        
        ctx.beginPath();
        ctx.arc(srx, sry, segSize, 0, Math.PI * 2);
        ctx.fillStyle = "#12051a";
        ctx.strokeStyle = segRainbow;
        ctx.lineWidth = 3;
        ctx.shadowBlur = 10;
        ctx.shadowColor = segRainbow;
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 绘制主体头部 (使用屏幕坐标 rx, ry，修复渲染与实际物理碰撞脱节的问题)
    this.tier.draw(ctx, rx, ry, this.size, this.angle, this.time);

    if (this.inBush) {
      ctx.restore();
    }

    // 绘制名称与CP (根据天敌/猎物关系，渲染不同色彩及警示💀/🍃)
    ctx.save();
    ctx.textAlign = "center";
    ctx.shadowBlur = 4;
    ctx.shadowColor = "#000";
    
    if (isThreat) {
      ctx.fillStyle = "#ff3355"; // 霓虹红
      ctx.font = "bold 11px Noto Sans SC";
      ctx.fillText(`💀 ${this.tier.name} [天敌]`, rx, ry - this.size - 12);
    } else {
      ctx.fillStyle = "#33ff99"; // 霓虹绿
      ctx.font = "11px Noto Sans SC";
      ctx.fillText(`🍃 ${this.tier.name} [可吞噬]`, rx, ry - this.size - 12);
    }
    
    ctx.fillStyle = isThreat ? "#ff7788" : "#ccffdd";
    ctx.font = "10px monospace";
    ctx.fillText(`CP: ${Math.floor(this.cp)}`, rx, ry - this.size - 2);
    
    // 如果正在追捕玩家，头顶标记红叹号
    if (this.state === "CHASE" && this.target && this.target.isPlayer === undefined) {
      ctx.fillStyle = "#ff3333";
      ctx.font = "bold 14px sans-serif";
      ctx.fillText("❗", rx, ry - this.size - 24);
    }
    ctx.restore();
  }
}


// --- 核心游戏引擎变量与状态 ---

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const MAP_WIDTH = 3500;
const MAP_HEIGHT = 3500;

let player = null;
let foods = [];
let animals = [];
let obstacles = [];
let particles = [];
let gameTime = 0;
let score = 0;
let eatenCount = 0;
let startTime = 0;
let survivalTimeStr = "00:00";
let isPaused = false;
let isGameOver = false;
let gameActive = false;

const MAX_PARTICLES = 500;

function isInViewport(x, y, radius = 0) {
  const margin = 100 + radius;
  return x >= camera.x - margin &&
         x <= camera.x + canvas.width + margin &&
         y >= camera.y - margin &&
         y <= camera.y + canvas.height + margin;
}

// 60FPS Timestep 频率控制器变量
let lastTime = 0;
let accumulator = 0;
const deltaTime = 1000 / 60;

let hudUpdateTimer = 0;
const HUD_UPDATE_INTERVAL = 10;

// 受击与无敌状态变量
let playerHitCooldown = 0; // 受击无敌帧倒计时
let screenFlashOpacity = 0; // 屏幕红屏受击反馈透明度

// 摄像机视口
const camera = { x: 0, y: 0 };

// 操控输入
const joystickInput = { x: 0, y: 0 };
const keyboardInput = { w: false, a: false, s: false, d: false };

// 摇杆控制UI状态
let joystickActive = false;
let joystickStartPos = { x: 0, y: 0 };
let joystickCurPos = { x: 0, y: 0 };
const joystickThreshold = 60; // 摇杆最大偏移值 px

// 用于事件滚屏日志
const eventLogs = [];


// --- 初始化及重置 ---

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener("resize", resizeCanvas);
resizeCanvas();

function initGame() {
  player = new Player(MAP_WIDTH / 2, MAP_HEIGHT / 2);
  foods = [];
  animals = [];
  obstacles = [];
  particles = [];
  gameTime = 0;
  score = 0;
  eatenCount = 0;
  startTime = Date.now();
  survivalTimeStr = "00:00";
  isPaused = false;
  isGameOver = false;
  
  // 重置时间同步、受击无敌以及屏幕闪烁状态
    lastTime = 0;
    accumulator = 0;
    playerHitCooldown = 0;
    screenFlashOpacity = 0;
    hudUpdateTimer = 0;
    clearTierCache();
  
  // 1. 生成树木和灌木 (随机分布)
  const totalObstacles = 75;
  for (let i = 0; i < totalObstacles; i++) {
    const isBush = Math.random() < 0.45; // 45% 概率为灌木，55%为大树
    const x = 100 + Math.random() * (MAP_WIDTH - 200);
    const y = 100 + Math.random() * (MAP_HEIGHT - 200);
    // 避免重叠玩家初始点太近
    const dx = x - player.x;
    const dy = y - player.y;
    if (Math.sqrt(dx*dx + dy*dy) < 200) {
      i--;
      continue;
    }
    obstacles.push(new Obstacle(x, y, isBush));
  }

  // 2. 生成初始能量果实
  spawnFoods(180);

  // 3. 生成初始 AI 动物
  // 我们初始生成大约 35 只 AI，它们的战力在 10 ~ 1200 之间波动
  spawnAnimals(35);

  // 4. 重置 HUD
  updateHUD();
  
  // 5. 播放背景音乐
  sounds.playBGM();
}

function spawnFoods(count) {
  for (let i = 0; i < count; i++) {
    const x = 50 + Math.random() * (MAP_WIDTH - 100);
    const y = 50 + Math.random() * (MAP_HEIGHT - 100);
    
    // 决定果实品质
    const rand = Math.random();
    let type = 0;
    if (rand > 0.92) type = 2; // 黄金果
    else if (rand > 0.75) type = 1; // 稀有果
    
    foods.push(new Food(x, y, type));
  }
}

let animalIdCounter = 1;
function spawnAnimals(count) {
  const playerCP = player ? player.cp : 10;
  for (let i = 0; i < count; i++) {
    const x = 80 + Math.random() * (MAP_WIDTH - 160);
    const y = 80 + Math.random() * (MAP_HEIGHT - 160);

    if (player) {
      const distToPlayer = Math.sqrt((x - player.x)**2 + (y - player.y)**2);
      if (distToPlayer < 300) {
        i--;
        continue; // 离玩家太近则重新随机
      }
    }

    // 动态战力生成：保证周围动物大小贴近玩家角色级别，构成合理的捕食层级
    let randCP = 10;
    const randVal = Math.random();
    if (randVal < 0.60) {
      // 60% 概率：战力在当前角色的 0.6 ~ 1.3 倍之间 (同级别或略高)
      randCP = playerCP * (0.6 + Math.random() * 0.7);
    } else if (randVal < 0.85) {
      // 25% 概率：战力在当前角色的 0.25 ~ 0.6 倍之间 (易吞噬的小食物)
      randCP = playerCP * (0.25 + Math.random() * 0.35);
    } else {
      // 15% 概率：战力在当前角色的 1.3 ~ 1.8 倍之间 (比玩家略强的天敌，增加逃亡乐趣)
      randCP = playerCP * (1.3 + Math.random() * 0.5);
    }

    // 强制限定最低战力为 10
    randCP = Math.max(10, Math.floor(randCP));

    animals.push(new Animal(animalIdCounter++, x, y, randCP));
  }
}


// --- 核心循环逻辑 (带 60FPS 频率限制与平滑更新，解决高刷新率显示器下运行过快的问题) ---

function gameLoop(timestamp) {
  if (!gameActive) return;

  if (!timestamp) {
    requestAnimationFrame(gameLoop);
    return;
  }

  if (!lastTime) lastTime = timestamp;
  let elapsed = timestamp - lastTime;
  lastTime = timestamp;

  // 限制单帧最大时间增量，防止挂起崩溃
  if (elapsed > 100) elapsed = 100;
  
  accumulator += elapsed;
  let updated = false;

  while (accumulator >= deltaTime) {
    if (!isPaused && !isGameOver) {
      updateEntities();
      updated = true;
    }
    accumulator -= deltaTime;
  }
  
  renderGame();
  
  requestAnimationFrame(gameLoop);
}

function updateEntities() {
  gameTime++;

  // 递减受击无敌倒计时与更新屏幕红闪透明度
  if (playerHitCooldown > 0) playerHitCooldown--;
  if (screenFlashOpacity > 0) screenFlashOpacity = Math.max(0, screenFlashOpacity - 0.02);
  
  // 1. 更新玩家
  player.update(joystickInput, keyboardInput, MAP_WIDTH, MAP_HEIGHT, obstacles);
  
  // 2. 摄像机平滑跟随玩家 (中心对齐，并保持在地图内)
  const targetCamX = player.x - canvas.width / 2;
  const targetCamY = player.y - canvas.height / 2;
  camera.x += (targetCamX - camera.x) * 0.1;
  camera.y += (targetCamY - camera.y) * 0.1;
  camera.x = Math.max(0, Math.min(MAP_WIDTH - canvas.width, camera.x));
  camera.y = Math.max(0, Math.min(MAP_HEIGHT - canvas.height, camera.y));

  // 3. 更新障碍物透明度
  obstacles.forEach(obs => obs.update(player));

  // 4. 更新能量果实
  foods.forEach(fd => fd.update(gameTime));

  // 5. 吞噬检测 A: 玩家吞噬能量果实
  for (let i = foods.length - 1; i >= 0; i--) {
    const fd = foods[i];
    const dx = player.x - fd.x;
    const dy = player.y - fd.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    
    if (dist < player.size + fd.radius) {
      // 增加CP
      player.cp += fd.cpVal;
      sounds.playEatSound();
      
      // 生成吃食粒子
      createExplosionParticles(fd.x, fd.y, fd.color, 6);
      
      // 移除并补充
      foods.splice(i, 1);
      spawnFoods(1);
    }
  }

  // 6. 更新 AI 动物
  let beingChasedByPlayerEnemy = false; // 检测是否有高CP怪物在追杀玩家
  
  for (let i = animals.length - 1; i >= 0; i--) {
    const ai = animals[i];
    
    // AI 自我决策更新
    ai.update(player, foods, animals, MAP_WIDTH, MAP_HEIGHT, obstacles);

    // 检测该 AI 是否正在追杀玩家
    if (ai.state === "CHASE" && ai.target === player) {
      beingChasedByPlayerEnemy = true;
    }

    // AI 吞噬能量果实
    for (let k = foods.length - 1; k >= 0; k--) {
      const fd = foods[k];
      const adx = ai.x - fd.x;
      const ady = ai.y - fd.y;
      if (Math.sqrt(adx*adx + ady*ady) < ai.size + fd.radius) {
        ai.cp += fd.cpVal;
        foods.splice(k, 1);
        spawnFoods(1);
      }
    }

    // 吞噬检测 B: 玩家与 AI 之间的吞噬冲突
    const pdx = player.x - ai.x;
    const pdy = player.y - ai.y;
    const pdist = Math.sqrt(pdx * pdx + pdy * pdy);

    if (pdist < player.size + ai.size) {
      if (player.cp > ai.cp) {
        // 玩家吃掉该 AI
        const gainCP = Math.max(15, Math.floor(ai.cp * 0.35));
        player.cp += gainCP;
        eatenCount++;
        
        pushEventLog(`🎉 吞噬成功！你吃掉了【${ai.tier.name}】，战力 +${gainCP}`, false);
        sounds.playEatSound();
        createExplosionParticles(ai.x, ai.y, ai.tier.color, 25);
        
        animals.splice(i, 1);
        spawnAnimals(1); // 重新生成一只补充生态
        continue;
      } else if (player.cp < ai.cp) {
        // 被天敌袭击：扣减战力CP、触发受击推开与无敌效果，防止直接暴毙
        handlePlayerHit(ai);
      }
    }

    // 吞噬检测 C: AI 与 AI 之间的吞噬冲突 (优化：只检测附近的AI，减少O(n²)复杂度)
    for (let j = i + 1; j < animals.length; j++) {
      const other = animals[j];
      const maxDist = ai.size + other.size + 20;
      const distSq = Utils.distSq(ai.x, ai.y, other.x, other.y);
      
      if (distSq < maxDist * maxDist) {
        const adist = Math.sqrt(distSq);
        if (adist < ai.size + other.size) {
          if (ai.cp > other.cp) {
            // ai 吃掉 other
            const gain = Math.max(15, Math.floor(other.cp * 0.35));
            ai.cp += gain;
            
            // 如果吃掉的事件发生在屏幕附近，显示事件日志
            if (Utils.distSq(ai.x, ai.y, player.x, player.y) < 640000) {
              pushEventLog(`🌲 生态：【${ai.tier.name}】捕食了【${other.tier.name}】`, false);
            }

            createExplosionParticles(other.x, other.y, other.tier.color, 12);
            animals.splice(j, 1);
            spawnAnimals(1);
            j--;
          } else if (other.cp > ai.cp) {
            // other 吃掉 ai
            const gain = Math.max(15, Math.floor(ai.cp * 0.35));
            other.cp += gain;
            
            if (Utils.distSq(other.x, other.y, player.x, player.y) < 640000) {
              pushEventLog(`🌲 生态：【${other.tier.name}】捕食了【${ai.tier.name}】`, false);
            }

            createExplosionParticles(ai.x, ai.y, ai.tier.color, 12);
            animals.splice(i, 1);
            spawnAnimals(1);
            break;
          }
        }
      }
    }
  }

  // 7. 处理被追捕警告罩与心跳音效
  const warningOverlay = document.getElementById("warning-overlay");
  if (beingChasedByPlayerEnemy) {
    if (warningOverlay.classList.contains("hidden")) {
      warningOverlay.classList.remove("hidden");
      sounds.startChasePulse();
      pushEventLog(`⚠️ 警报：你正在被强大天敌追杀，快躲入灌木丛！`, true);
    }
  } else {
    if (!warningOverlay.classList.contains("hidden")) {
      warningOverlay.classList.add("hidden");
      sounds.stopChasePulse();
    }
  }

  // 8. 更新粒子系统
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.update();
    if (p.life <= 0) {
      particles.splice(i, 1);
    }
  }

  // 9. 更新计时器与界面信息
  const survSecs = Math.floor((Date.now() - startTime) / 1000);
  const m = String(Math.floor(survSecs / 60)).padStart(2, '0');
  const s = String(survSecs % 60).padStart(2, '0');
  survivalTimeStr = `${m}:${s}`;

  // 优化：降低 HUD 更新频率，避免每帧都操作 DOM
  hudUpdateTimer++;
  if (hudUpdateTimer >= HUD_UPDATE_INTERVAL) {
    hudUpdateTimer = 0;
    updateHUD();
  }
}

function createExplosionParticles(x, y, color, count) {
  const maxAdd = MAX_PARTICLES - particles.length;
  const actualCount = Math.min(count, maxAdd);
  
  for (let i = 0; i < actualCount; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = 1 + Math.random() * 5;
    const vx = Math.cos(ang) * spd;
    const vy = Math.sin(ang) * spd;
    particles.push(new Particle(
      x, y, 
      color, 
      vx, vy, 
      20 + Math.random() * 20, 
      2 + Math.random() * 4
    ));
  }
}

// 处理玩家被天敌撞击后的战力减少、受击推开与无敌闪烁
function handlePlayerHit(enemy) {
  if (playerHitCooldown > 0) return;
  
  // 开启无敌状态 (1秒无敌帧)
  playerHitCooldown = 60;
  
  // 扣除当前战力的 15%，且最小扣除量为 8 CP
  const lossCP = Math.max(8, Math.floor(player.cp * 0.15));
  player.cp -= lossCP;
  
  // 滚屏日志警告
  pushEventLog(`💥 警告！你被【${enemy.tier.name}】袭击，战力削减 -${lossCP} CP！`, true);
  
  // 弹性反向推开物理效果
  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist > 0) {
    const pushForce = 10;
    player.vx += (dx / dist) * pushForce;
    player.vy += (dy / dist) * pushForce;
  }
  
  // 播放受击音效与红屏闪烁
  screenFlashOpacity = 0.55;
  sounds.playHitSound();
  createExplosionParticles(player.x, player.y, "#ff3333", 15);
  
  // 退化检测
  const newTier = getTierByCP(player.cp);
  if (newTier.level < player.level) {
    player.level = newTier.level;
    player.tier = newTier;
    pushEventLog(`⚠️ 严重警告！战力衰退，你退化回了【${newTier.name}】！`, true);
    sounds.playDeEvolveSound();
    createExplosionParticles(player.x, player.y, "#ffcc00", 25);
  }
  
  // 死亡检测
  if (player.cp < 10) {
    player.cp = 0;
    triggerGameOver();
  }
}

// --- 渲染模块 ---

function renderGame() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // 1. 绘制暗色森林平铺网格底图
  drawForestGrid();

  // 2. 绘制漂浮在空中的萤火虫粒子 (背景环境，限制数量)
  if (Math.random() < 0.08 && particles.length < MAX_PARTICLES) {
    particles.unshift(new Particle(
      Math.random() * MAP_WIDTH, Math.random() * MAP_HEIGHT,
      "#99ff33",
      (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4,
      120 + Math.random() * 120,
      1.5 + Math.random() * 2
    ));
  }

  // 3. 绘制果实 (视口剔除优化)
  for (let i = 0; i < foods.length; i++) {
    const fd = foods[i];
    if (isInViewport(fd.x, fd.y, fd.radius)) {
      fd.draw(ctx, camera);
    }
  }

  // 4. 绘制粒子 (视口剔除优化)
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    if (isInViewport(p.x, p.y, p.size)) {
      p.draw(ctx, camera);
    }
  }

  // 5. 绘制 AI 动物 (视口剔除优化)
  for (let i = 0; i < animals.length; i++) {
    const ai = animals[i];
    if (isInViewport(ai.x, ai.y, ai.size)) {
      ai.draw(ctx, camera);
    }
  }

  // 6. 绘制玩家
  player.draw(ctx, camera, gameTime);

  // 7. 绘制树木与灌木丛 (视口剔除优化，树冠会盖在生物头顶，增加隐藏效果)
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if (isInViewport(obs.x, obs.y, obs.radius)) {
      obs.draw(ctx, camera);
    }
  }

  // 8. 绘制虚拟手势摇杆 (仅在触摸激活状态下)
  if (joystickActive) {
    drawVirtualJoystickUI();
  }

  // 9. 渲染小地图 (极具质感的高级界面)
  drawMinimap();

  // 10. 绘制玩家受击红色闪烁遮罩
  if (screenFlashOpacity > 0) {
    ctx.save();
    ctx.fillStyle = `rgba(255, 0, 0, ${screenFlashOpacity})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  }
}

function drawForestGrid() {
  const gridSpacing = 160;
  const startX = Math.floor(camera.x / gridSpacing) * gridSpacing;
  const startY = Math.floor(camera.y / gridSpacing) * gridSpacing;
  
  ctx.save();
  ctx.strokeStyle = "rgba(0, 255, 204, 0.035)";
  ctx.lineWidth = 1;

  for (let x = startX; x < startX + canvas.width + gridSpacing; x += gridSpacing) {
    ctx.beginPath();
    ctx.moveTo(x - camera.x, 0);
    ctx.lineTo(x - camera.x, canvas.height);
    ctx.stroke();
  }
  for (let y = startY; y < startY + canvas.height + gridSpacing; y += gridSpacing) {
    ctx.beginPath();
    ctx.moveTo(0, y - camera.y);
    ctx.lineTo(canvas.width, y - camera.y);
    ctx.stroke();
  }

  // 绘制地图边缘高亮警戒线
  ctx.strokeStyle = "rgba(255, 51, 102, 0.25)";
  ctx.lineWidth = 4;
  ctx.strokeRect(-camera.x, -camera.y, MAP_WIDTH, MAP_HEIGHT);
  ctx.restore();
}

function drawVirtualJoystickUI() {
  ctx.save();
  
  // 绘制摇杆底圈
  ctx.beginPath();
  ctx.arc(joystickStartPos.x, joystickStartPos.y, joystickThreshold, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255, 255, 255, 0.04)";
  ctx.strokeStyle = "rgba(0, 255, 204, 0.3)";
  ctx.lineWidth = 2;
  ctx.fill();
  ctx.stroke();

  // 绘制控制键摇杆红点/蓝点
  ctx.beginPath();
  ctx.arc(joystickCurPos.x, joystickCurPos.y, 22, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0, 243, 255, 0.7)";
  ctx.shadowBlur = 8;
  ctx.shadowColor = "#00f3ff";
  ctx.fill();
  
  ctx.restore();
}

function drawMinimap() {
  const mapSize = 130; // 宽高的像素大小
  const padding = 20;
  
  // 位置：右下角 (排除暂停按钮的偏移)
  const mx = canvas.width - mapSize - padding;
  const my = canvas.height - mapSize - padding - 50;

  ctx.save();
  // 小地图毛玻璃底板
  ctx.fillStyle = "rgba(5, 12, 30, 0.75)";
  ctx.strokeStyle = "rgba(0, 255, 204, 0.25)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(mx, my, mapSize, mapSize, 8);
  ctx.fill();
  ctx.stroke();

  const scale = mapSize / MAP_WIDTH;

  // 绘制大树和灌木丛
  obstacles.forEach(obs => {
    ctx.fillStyle = obs.isBush ? "rgba(51, 204, 102, 0.4)" : "rgba(255, 51, 102, 0.2)";
    ctx.beginPath();
    ctx.arc(mx + obs.x * scale, my + obs.y * scale, obs.radius * scale, 0, Math.PI * 2);
    ctx.fill();
  });

  // 绘制红点天敌/猎物 AI
  animals.forEach(ai => {
    if (ai.cp > player.cp) {
      ctx.fillStyle = "#ff3333"; // 强大敌人为红点
    } else {
      ctx.fillStyle = "#99ff33"; // 弱小猎物为绿点
    }
    ctx.beginPath();
    ctx.arc(mx + ai.x * scale, my + ai.y * scale, 2.5, 0, Math.PI * 2);
    ctx.fill();
  });

  // 绘制玩家黄点
  ctx.fillStyle = "#ffcc00";
  ctx.shadowBlur = 6;
  ctx.shadowColor = "#ffcc00";
  ctx.beginPath();
  ctx.arc(mx + player.x * scale, my + player.y * scale, 3.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}


// --- 游戏 UI 及事件响应 ---

function updateHUD() {
  // 战力数值
  document.getElementById("player-cp-val").innerText = Math.floor(player.cp);
  document.getElementById("player-tier-name").innerText = player.tier.name;
  
  // 经验/进化升级进度
  const currentTier = player.tier;
  const nextCP = currentTier.nextCP;
  const minCP = currentTier.minCP;
  
  let pct = 0;
  let xpStr = "";
  if (nextCP === 999999) {
    pct = 100;
    xpStr = "MAX (终极形态)";
    document.getElementById("player-lv-badge").innerText = "Lv.MAX";
  } else {
    const range = nextCP - minCP;
    const progress = player.cp - minCP;
    pct = Math.min(100, Math.max(0, (progress / range) * 100));
    xpStr = `${Math.floor(player.cp)} / ${nextCP}`;
    document.getElementById("player-lv-badge").innerText = `Lv.${currentTier.level}`;
  }
  
  document.getElementById("player-xp-bar").style.width = `${pct}%`;
  document.getElementById("xp-text").innerText = xpStr;

  // 头像微光颜色改变
  const avatar = document.getElementById("player-avatar");
  avatar.style.background = `radial-gradient(circle, #fff 10%, ${currentTier.color} 80%)`;
  avatar.style.boxShadow = `0 0 15px ${currentTier.color}`;

  // 渲染 HUD 右侧生态圈食物链 (显示玩家和最强的几个 AI)
  renderHUDLeaderboard();
}

function renderHUDLeaderboard() {
  const leaderboardList = document.getElementById("game-leaderboard");
  leaderboardList.innerHTML = "";

  // 混合玩家和 AI 的战力信息进行排序
  const members = [];
  members.push({ name: player.tier.name + " (你)", cp: player.cp, isPlayer: true });
  animals.forEach(ai => {
    members.push({ name: ai.tier.name, cp: ai.cp, isPlayer: false });
  });

  // 按 CP 排序，截取前 5
  members.sort((a, b) => b.cp - a.cp);
  const top5 = members.slice(0, 5);

  top5.forEach((m, idx) => {
    const li = document.createElement("li");
    
    let colorStyle = "";
    let namePrefix = "";
    if (m.isPlayer) {
      li.className = "is-player";
      namePrefix = "⭐ ";
    } else {
      if (m.cp > player.cp) {
        colorStyle = "color: #ff4d6d;"; // 天敌为红色
        namePrefix = "💀 ";
      } else {
        colorStyle = "color: #4df3a9;"; // 猎物为绿色
        namePrefix = "🍃 ";
      }
    }
    
    let icon = "🌲";
    if (idx === 0) icon = "👑";
    
    li.innerHTML = `<span style="${colorStyle}">${icon} ${idx+1}. ${namePrefix}${m.name}</span><span style="${colorStyle}">${Math.floor(m.cp)}</span>`;
    leaderboardList.appendChild(li);
  });
}

function pushEventLog(msg, isWarning = false) {
  const container = document.getElementById("event-log-container");
  
  const logDiv = document.createElement("div");
  logDiv.className = `event-log ${isWarning ? 'warning-log' : ''}`;
  logDiv.innerText = msg;
  
  container.appendChild(logDiv);
  
  // 3.8秒后彻底移除该 DOM
  setTimeout(() => {
    logDiv.remove();
  }, 3800);
}

function triggerEvolution(newTierName) {
  sounds.playEvolveSound();
  
  // 进化金光爆炸粒子
  createExplosionParticles(player.x, player.y, "#ffcc00", 40);

  // 显示进化提示横幅
  const banner = document.getElementById("evolve-banner");
  const desc = document.getElementById("evolve-desc");
  desc.innerText = `进化为：${newTierName}`;
  banner.classList.remove("hidden");
  
  // 复制一份旧的重现隐藏
  const oldBanner = banner;
  setTimeout(() => {
    oldBanner.classList.add("hidden");
  }, 3200);

  pushEventLog(`🌟 奇迹诞生！你突破自我，进化为了【${newTierName}】！`, false);
  
  updateHUD();
}

function triggerGameOver() {
  isGameOver = true;
  sounds.playGameOverSound();
  
  // 记录排行榜
  saveHighScore(Math.floor(player.cp), player.tier.name);

  // 结算面板统计更新
  document.getElementById("stat-cp").innerText = Math.floor(player.cp);
  document.getElementById("stat-tier").innerText = player.tier.name;
  document.getElementById("stat-time").innerText = survivalTimeStr;
  document.getElementById("stat-eaten").innerText = eatenCount;

  // 显示结算模态框
  document.getElementById("game-over-modal").classList.remove("hidden");
}


// --- 本地排行榜管理 ---

function saveHighScore(cp, tierName) {
  let records = [];
  try {
    records = JSON.parse(localStorage.getItem("forest_evolve_records")) || [];
  } catch (e) {
    records = [];
  }

  const now = new Date();
  const dateStr = `${now.getMonth() + 1}/${now.getDate()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  records.push({
    cp: cp,
    tier: tierName,
    date: dateStr
  });

  // 降序排序，仅保留前5名
  records.sort((a, b) => b.cp - a.cp);
  records = records.slice(0, 5);

  localStorage.setItem("forest_evolve_records", JSON.stringify(records));
  loadMenuLeaderboard();
}

function loadMenuLeaderboard() {
  const listEl = document.getElementById("menu-leaderboard-list");
  listEl.innerHTML = "";

  let records = [];
  try {
    records = JSON.parse(localStorage.getItem("forest_evolve_records")) || [];
  } catch (e) {
    records = [];
  }

  if (records.length === 0) {
    listEl.innerHTML = `<li class="empty-list">暂无记录，快去探索进化吧！</li>`;
    return;
  }

  records.forEach((rec, index) => {
    const li = document.createElement("li");
    
    let rankClass = "";
    let medal = index + 1;
    if (index === 0) rankClass = "gold";
    else if (index === 1) rankClass = "silver";
    else if (index === 2) rankClass = "bronze";

    li.innerHTML = `
      <span class="rank-num ${rankClass}">${medal}</span>
      <span class="rank-name">${rec.tier} <small style="color:rgba(255,255,255,0.4)">(${rec.date})</small></span>
      <span class="rank-score">CP ${rec.cp}</span>
    `;
    listEl.appendChild(li);
  });
}


// --- 输入控制监听绑定 ---

// 1. 键盘按键监听
window.addEventListener("keydown", (e) => {
  const key = e.key.toLowerCase();
  if (key === "w" || e.key === "ArrowUp") keyboardInput.w = true;
  if (key === "s" || e.key === "ArrowDown") keyboardInput.s = true;
  if (key === "a" || e.key === "ArrowLeft") keyboardInput.a = true;
  if (key === "d" || e.key === "ArrowRight") keyboardInput.d = true;
  
  // 空格键快捷暂停
  if (e.key === " " && gameActive && !isGameOver) {
    e.preventDefault();
    togglePauseGame();
  }
});

window.addEventListener("keyup", (e) => {
  const key = e.key.toLowerCase();
  if (key === "w" || e.key === "ArrowUp") keyboardInput.w = false;
  if (key === "s" || e.key === "ArrowDown") keyboardInput.s = false;
  if (key === "a" || e.key === "ArrowLeft") keyboardInput.a = false;
  if (key === "d" || e.key === "ArrowRight") keyboardInput.d = false;
});

// 2. 屏幕触摸滑动虚拟摇杆绑定
window.addEventListener("touchstart", (e) => {
  if (!gameActive || isPaused || isGameOver) return;

  const touch = e.touches[0];
  // 摇杆判定只在左半屏幕触发
  if (touch.clientX < window.innerWidth / 2) {
    joystickActive = true;
    joystickStartPos = { x: touch.clientX, y: touch.clientY };
    joystickCurPos = { x: touch.clientX, y: touch.clientY };
    
    // 清除摇杆输入
    joystickInput.x = 0;
    joystickInput.y = 0;
  }
}, { passive: true });

window.addEventListener("touchmove", (e) => {
  if (!joystickActive) return;

  const touch = e.touches[0];
  joystickCurPos = { x: touch.clientX, y: touch.clientY };

  // 向量位移计算
  const dx = joystickCurPos.x - joystickStartPos.x;
  const dy = joystickCurPos.y - joystickStartPos.y;
  const dist = Math.sqrt(dx * dx + dy * dy);

  if (dist > 0) {
    const angle = Math.atan2(dy, dx);
    const clampDist = Math.min(dist, joystickThreshold);

    // 映射回归一化的摇杆输入量 [-1, 1]
    joystickInput.x = (dx / dist) * (clampDist / joystickThreshold);
    joystickInput.y = (dy / dist) * (clampDist / joystickThreshold);

    // 限制摇杆旋钮位置在圆环范围内
    joystickCurPos.x = joystickStartPos.x + Math.cos(angle) * clampDist;
    joystickCurPos.y = joystickStartPos.y + Math.sin(angle) * clampDist;
  }
}, { passive: true });

window.addEventListener("touchend", () => {
  joystickActive = false;
  joystickInput.x = 0;
  joystickInput.y = 0;
});


// --- 界面元素动作监听器 (DOM Interactivity) ---

// (A) 音效开/关切换
document.getElementById("sound-toggle").addEventListener("click", (e) => {
  const isPlaying = sounds.toggle();
  
  const muteIcon = document.querySelector(".sound-icon.mute");
  const playIcon = document.querySelector(".sound-icon.play");

  if (isPlaying) {
    muteIcon.classList.add("hidden");
    playIcon.classList.remove("hidden");
  } else {
    muteIcon.classList.remove("hidden");
    playIcon.classList.add("hidden");
  }
});

// (B) 模式选择锁定提示
document.getElementById("btn-mode-b").addEventListener("click", () => showToast("生存挑战模式正在紧锣密鼓开发中，敬请期待！"));
document.getElementById("btn-mode-c").addEventListener("click", () => showToast("多人/AI大乱斗竞技场即将开启，敬请期待！"));

function showToast(text) {
  const toast = document.getElementById("toast");
  toast.innerText = text;
  toast.classList.remove("hidden");
  toast.style.opacity = "1";
  toast.style.transform = "translateX(-50%) translateY(0)";

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateX(-50%) translateY(10px)";
    setTimeout(() => {
      toast.classList.add("hidden");
    }, 300);
  }, 2200);
}

// (C) 开始游戏
document.getElementById("btn-start").addEventListener("click", () => {
  // 确保音频上线
  sounds.init();
  if (sounds.ctx && sounds.ctx.state === 'suspended') {
    sounds.ctx.resume();
  }
  
  // 界面滑转
  document.getElementById("main-menu").classList.add("hidden");
  document.getElementById("game-container").classList.remove("hidden");
  
  gameActive = true;
  initGame();
  gameLoop();
});

// (D) 暂停面板控制
const pauseBtn = document.getElementById("btn-pause");
const pauseModal = document.getElementById("pause-modal");
const resumeBtn = document.getElementById("btn-resume");
const pauseMenuBtn = document.getElementById("btn-pause-menu");

function togglePauseGame() {
  isPaused = !isPaused;
  if (isPaused) {
    pauseModal.classList.remove("hidden");
    sounds.stopChasePulse();
  } else {
    pauseModal.classList.add("hidden");
    // 如果依然被追杀，继续警报
    let beingChased = false;
    for (let ai of animals) {
      if (ai.state === "CHASE" && ai.target === player) {
        beingChased = true;
        break;
      }
    }
    if (beingChased) {
      sounds.startChasePulse();
    }
  }
}

pauseBtn.addEventListener("click", togglePauseGame);
resumeBtn.addEventListener("click", togglePauseGame);

pauseMenuBtn.addEventListener("click", () => {
  pauseModal.classList.add("hidden");
  returnToMainMenu();
});

// (E) 游戏结束面板控制
document.getElementById("btn-restart").addEventListener("click", () => {
  document.getElementById("game-over-modal").classList.add("hidden");
  initGame();
});

document.getElementById("btn-menu").addEventListener("click", () => {
  document.getElementById("game-over-modal").classList.add("hidden");
  returnToMainMenu();
});

function returnToMainMenu() {
  gameActive = false;
  sounds.stopBGM();
  sounds.stopChasePulse();
  
  document.getElementById("game-container").classList.add("hidden");
  document.getElementById("main-menu").classList.remove("hidden");
  loadMenuLeaderboard();
}

// --- 初始化加载 ---
// 首次启动，加载菜单排行榜数据
loadMenuLeaderboard();
