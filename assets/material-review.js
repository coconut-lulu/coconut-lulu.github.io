'use strict';
(() => {
  // Set this only after a permanent public deployment is verified.
  const onlineEntry = 'https://profound-kheer-c5028b.netlify.app/review/?from=portfolio';
  const localEntry = 'http://127.0.0.1:4290/?from=portfolio';
  const local = location.protocol === 'file:' ||
    ['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  const mounted = /^https?:$/.test(location.protocol) && location.pathname.startsWith('/portfolio/');
  const destination = onlineEntry || (mounted ? new URL('/?from=portfolio', location.origin).href :
    local ? localEntry : '');
  document.querySelectorAll('[data-review-link]').forEach(link => {
    if (destination) {
      link.href = destination;
      return;
    }
    link.href = '#review-availability';
    const notice = document.getElementById('review-availability');
    if (notice) {
      notice.textContent = '素材验收台的公开服务尚未发布，当前支持在作者本机体验。';
      notice.hidden = false;
    }
  });

  const before = document.getElementById('review-before-video');
  const after = document.getElementById('review-after-video');
  const play = document.getElementById('review-demo-play');
  const status = document.getElementById('review-demo-status');
  if (!before || !after || !play || !status) return;
  const videos = [before, after];
  let synchronizing = false;
  let starting = false;
  let mediaLoaded = false;
  const prepareVideos = () => {
    if (mediaLoaded) return;
    mediaLoaded = true;
    for (const video of videos) {
      video.querySelectorAll('source[data-src]').forEach(source => { source.src = source.dataset.src; });
      video.preload = 'metadata';
      video.load();
    }
  };
  const proof = document.getElementById('review-project-details');
  proof?.addEventListener('toggle', () => { if (proof.open) prepareVideos(); });
  if (proof?.open) prepareVideos();
  const label = running => {
    play.innerHTML = running ? '暂停对照 <span aria-hidden="true">Ⅱ</span>' :
      '对照播放 5 秒 <span aria-hidden="true">▶</span>';
  };
  const synchronize = (source, action) => {
    if (synchronizing) return;
    synchronizing = true;
    for (const video of videos) {
      if (video !== source) action(video);
    }
    synchronizing = false;
  };
  const pause = () => {
    videos.forEach(video => video.pause());
    label(false);
    status.textContent = '已暂停，可继续播放或拖动进度回看。';
  };
  const start = async source => {
    if (starting) return;
    prepareVideos();
    starting = true;
    play.disabled = true;
    try {
      if (source.ended || source.currentTime >= source.duration - 0.1) source.currentTime = 0;
      synchronize(source, video => { video.currentTime = source.currentTime; });
      await Promise.all(videos.map(video => video.play()));
      label(true);
      status.textContent = '正在同步播放：关注前 2 秒商品，后 3 秒画面保留。';
    } catch {
      pause();
      status.textContent = '对照播放未能开始，请使用两侧视频的播放按钮。';
    } finally {
      starting = false;
      play.disabled = false;
    }
  };
  play.addEventListener('click', () => {
    if (videos.some(video => !video.paused)) pause();
    else start(before);
  });
  for (const video of videos) {
    video.addEventListener('play', () => { if (!starting) start(video); });
    video.addEventListener('pause', () => {
      if (!starting) {
        synchronize(video, other => other.pause());
        label(false);
        if (!videos.some(other => other.ended)) status.textContent = '已暂停，可继续播放或拖动进度回看。';
      }
    });
    video.addEventListener('seeking', () => {
      synchronize(video, other => {
        if (Math.abs(other.currentTime - video.currentTime) > 0.08) other.currentTime = video.currentTime;
      });
    });
    video.addEventListener('timeupdate', () => {
      if (video === before && !video.paused) {
        synchronize(video, other => {
          if (Math.abs(other.currentTime - video.currentTime) > 0.18) other.currentTime = video.currentTime;
        });
      }
    });
    video.addEventListener('ended', () => {
      pause();
      status.textContent = '已播完：前 2 秒已试修，后 3 秒保留。可再次对照播放。';
    });
    video.addEventListener('error', () => {
      pause();
      status.textContent = '样例视频未能加载，请确认 assets/review-evidence 目录完整。';
    });
  }
})();
