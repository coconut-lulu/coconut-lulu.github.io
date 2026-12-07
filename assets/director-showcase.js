'use strict';
(() => {
  const video = document.getElementById('director-demo-video');
  const button = document.querySelector('[data-director-play]');
  const status = document.getElementById('director-video-status');
  if (!video || !button || !status) return;
  let starting = false;
  const showStatus = message => {
    status.textContent = message;
    status.hidden = !message;
  };
  const pauseOtherVideos = active => {
    document.querySelectorAll('video').forEach(other => {
      if (other !== active && !other.paused) other.pause();
    });
  };
  // Coordinate with the existing work and comparison players in either direction.
  document.addEventListener('play', event => {
    if (event.target === video) pauseOtherVideos(video);
    else if (event.target instanceof HTMLVideoElement && !video.paused) video.pause();
  }, true);
  button.addEventListener('click', async () => {
    if (starting) return;
    starting = true;
    button.disabled = true;
    showStatus('正在加载演示视频…');
    if (!video.hasAttribute('src')) {
      video.src = video.dataset.src;
      video.load();
    } else if (video.error) {
      video.load();
    }
    video.controls = true;
    try {
      await video.play();
      button.hidden = true;
      showStatus('');
      video.focus({preventScroll:true});
    } catch {
      button.hidden = false;
      button.querySelector('[data-director-play-label]').textContent = '点击重试';
      showStatus('视频暂时未能播放，可重试或单独打开视频。');
    } finally {
      starting = false;
      button.disabled = false;
    }
  });
  video.addEventListener('playing', () => {
    button.hidden = true;
    showStatus('');
  });
  video.addEventListener('error', () => {
    if (!video.hasAttribute('src')) return;
    button.hidden = false;
    button.querySelector('[data-director-play-label]').textContent = '点击重试';
    showStatus('视频暂时未能播放，可重试或单独打开视频。');
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !video.paused) video.pause();
  });
})();
