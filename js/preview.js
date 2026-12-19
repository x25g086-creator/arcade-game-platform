window.initGamePreviews = function () {
  const mediaCards = document.querySelectorAll('.game-card-media');
  if (!mediaCards.length) return;

  // 自动识别设备：PC 端为 true，手机/平板端为 false
  const isHoverDevice = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  const playPreview = (card) => {
    const video = card.querySelector('.game-preview');
    if (!video) return;
    card.classList.add('is-playing');
    const p = video.play();
    if (p !== undefined) {
      p.catch(() => card.classList.remove('is-playing'));
    }
  };

  const stopPreview = (card) => {
    const video = card.querySelector('.game-preview');
    if (!video) return;
    card.classList.remove('is-playing');
    video.pause();
    video.currentTime = 0;
  };

  if (isHoverDevice) {
    // PC 端：鼠标移入播放，移出暂停并回到第 0 秒
    mediaCards.forEach((card) => {
      card.addEventListener('mouseenter', () => playPreview(card));
      card.addEventListener('mouseleave', () => stopPreview(card));
    });
  } else {
    // 手机端：滚动到可视区域（60% 进入屏幕）自动播放，滑出暂停
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            playPreview(entry.target);
          } else {
            stopPreview(entry.target);
          }
        });
      },
      { threshold: 0.6 }
    );
    mediaCards.forEach((card) => observer.observe(card));
  }
};