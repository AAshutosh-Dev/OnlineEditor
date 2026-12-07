const canvas = document.querySelector('#preview-canvas');
const context = canvas.getContext('2d', {alpha: false});
const imageInput = document.querySelector('#image-files');
const photoList = document.querySelector('#photo-list');
const dropZone = document.querySelector('#drop-zone');
const photoCount = document.querySelector('#photo-count');
const playButton = document.querySelector('#play-button');
const playIcon = document.querySelector('#play-icon');
const playLabel = document.querySelector('#play-label');
const scrubber = document.querySelector('#scrubber');
const timeLabel = document.querySelector('#time-label');
const emptyHint = document.querySelector('#empty-hint');
const durationInput = document.querySelector('#duration');
const durationOutput = document.querySelector('#duration-output');
const aspectSelect = document.querySelector('#aspect-ratio');
const formatLabel = document.querySelector('#format-label');
const motionEffect = document.querySelector('#motion-effect');
const videoEffect = document.querySelector('#video-effect');
const colorLook = document.querySelector('#color-look');
const contrastInput = document.querySelector('#contrast');
const contrastOutput = document.querySelector('#contrast-output');
const titleInput = document.querySelector('#project-title');
const titleDisplay = document.querySelector('#project-title-display');
const musicInput = document.querySelector('#music-file');
const musicName = document.querySelector('#music-name');
const musicAudio = document.querySelector('#music-audio');
const exportButton = document.querySelector('#export-button');
const downloadLink = document.querySelector('#download-link');
const statusMessage = document.querySelector('#status-message');
const effectCanvas = document.createElement('canvas');
const effectContext = effectCanvas.getContext('2d', {alpha: false});

const MAX_PHOTOS = 20;
const TRANSITION_SECONDS = 0.55;
const OUTPUT_SIZES = {
  vertical: [720, 1280],
  square: [900, 900],
  landscape: [1280, 720],
};
const FORMAT_LABELS = {
  vertical: '9:16 VERTICAL',
  square: '1:1 SQUARE',
  landscape: '16:9 LANDSCAPE',
};

const photos = [];
let nextPhotoId = 1;
let currentTime = 0;
let playbackOffset = 0;
let playbackStartedAt = 0;
let animationFrame = 0;
let isPlaying = false;
let isExporting = false;
let musicUrl = null;
let musicAudioContext = null;
let musicDestination = null;
let musicSource = null;
let lastDownloadUrl = null;

function setStatus(message) {
  statusMessage.textContent = message;
}

function formatTime(seconds) {
  const safeSeconds = Math.max(0, Math.floor(seconds || 0));
  return `${Math.floor(safeSeconds / 60)}:${String(safeSeconds % 60).padStart(2, '0')}`;
}

function secondsPerPhoto() {
  return Number(durationInput.value);
}

function totalDuration() {
  if (photos.length === 0) return 0;
  return photos.length * secondsPerPhoto() - (photos.length - 1) * TRANSITION_SECONDS;
}

function updateTimeDisplay(seconds) {
  const duration = totalDuration();
  const shownTime = Math.min(Math.max(0, seconds), duration);
  timeLabel.textContent = `${formatTime(shownTime)} / ${formatTime(Math.ceil(duration))}`;
  scrubber.value = duration ? String(Math.round((shownTime / duration) * 1000)) : '0';
}

function wrapCaption(text, maxWidth, font) {
  context.font = font;
  const words = text.trim().split(/\s+/);
  const lines = [];
  let line = '';

  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && context.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 4);
}

function drawPhoto(photo, progress, alpha = 1) {
  if (!photo || !photo.ready) return;

  const width = canvas.width;
  const height = canvas.height;
  const image = photo.image;
  const progressValue = Math.min(1, Math.max(0, progress));
  const coverScale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  let zoom = 1 + 0.1 * progressValue;
  let rotation = 0;
  let sway = Math.sin(progressValue * Math.PI) * width * 0.025;

  switch (motionEffect.value) {
    case 'spin':
      zoom = Math.SQRT2;
      rotation = progressValue * Math.PI * 2;
      sway = 0;
      break;
    case 'rotate':
      zoom = 1.16;
      rotation = Math.sin(progressValue * Math.PI * 2) * 0.07;
      sway = 0;
      break;
    case 'pulse':
      zoom = 1.04 + 0.055 * Math.sin(progressValue * Math.PI * 4);
      sway = 0;
      break;
    case 'none':
      zoom = 1;
      sway = 0;
      break;
  }

  const scale = coverScale * zoom;
  const drawWidth = image.naturalWidth * scale;
  const drawHeight = image.naturalHeight * scale;
  const direction = photo.id % 2 === 0 ? 1 : -1;
  const look = colorLook.value;
  const lookFilters = {
    original: '',
    'bold-blue': 'saturate(1.22) contrast(1.08)',
    vlogger: 'saturate(1.42) contrast(1.08) brightness(1.03)',
    'orange-teal': 'saturate(1.28) contrast(1.08) sepia(0.13) hue-rotate(-8deg)',
  };

  context.save();
  context.globalAlpha = alpha;
  context.translate(width / 2 + sway * direction, height / 2);
  context.rotate(rotation);
  context.filter = `${lookFilters[look] || ''} contrast(${contrastInput.value}%)`.trim();
  context.drawImage(
    image,
    -drawWidth / 2,
    -drawHeight / 2,
    drawWidth,
    drawHeight,
  );
  context.restore();

  context.save();
  context.globalAlpha = alpha;
  if (look === 'bold-blue') {
    context.globalCompositeOperation = 'soft-light';
    context.fillStyle = 'rgba(36, 90, 220, 0.24)';
    context.fillRect(0, 0, width, height);
  } else if (look === 'orange-teal') {
    const tint = context.createLinearGradient(0, 0, width, height);
    tint.addColorStop(0, 'rgba(24, 126, 145, 0.22)');
    tint.addColorStop(0.5, 'rgba(35, 75, 96, 0.04)');
    tint.addColorStop(1, 'rgba(255, 116, 48, 0.26)');
    context.globalCompositeOperation = 'soft-light';
    context.fillStyle = tint;
    context.fillRect(0, 0, width, height);
  }
  context.globalCompositeOperation = 'source-over';

  const shade = context.createLinearGradient(0, height * 0.52, 0, height);
  shade.addColorStop(0, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,0,0.68)');
  context.fillStyle = shade;
  context.fillRect(0, 0, width, height);

  const caption = photo.caption.trim();
  if (caption) {
    const fontSize = Math.round(width * 0.052);
    const font = `700 ${fontSize}px "DM Sans", "Segoe UI", sans-serif`;
    const lines = wrapCaption(caption, width * 0.82, font);
    const lineHeight = fontSize * 1.23;
    const paddingX = width * 0.055;
    const paddingY = fontSize * 0.42;
    const boxHeight = lines.length * lineHeight + paddingY * 2;
    const boxY = height - height * 0.075 - boxHeight;

    context.font = font;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = 'rgba(16, 17, 24, 0.58)';
    context.beginPath();
    context.roundRect(width * 0.08, boxY, width * 0.84, boxHeight, fontSize * 0.34);
    context.fill();
    context.fillStyle = '#ffffff';
    lines.forEach((line, index) => {
      context.fillText(
        line,
        width / 2,
        boxY + paddingY + lineHeight * (index + 0.5),
        width - paddingX * 2,
      );
    });
  }
  context.restore();
}

function drawVideoEffect(seconds) {
  const width = canvas.width;
  const height = canvas.height;

  if (videoEffect.value === 'vhs') {
    context.save();
    context.fillStyle = 'rgba(12, 18, 54, 0.10)';
    context.fillRect(0, 0, width, height);
    context.fillStyle = 'rgba(4, 6, 12, 0.2)';
    for (let y = 0; y < height; y += 6) context.fillRect(0, y, width, 1);
    const trackingY = Math.floor((seconds * 88) % height);
    context.fillStyle = 'rgba(228, 238, 255, 0.09)';
    context.fillRect(0, trackingY, width, 3);
    context.fillStyle = 'rgba(255, 255, 255, 0.12)';
    for (let i = 0; i < 38; i += 1) {
      const x = Math.random() * width;
      const y = Math.random() * height;
      context.fillRect(x, y, 1 + Math.random() * 5, 1);
    }
    context.fillStyle = 'rgba(245, 245, 255, 0.72)';
    context.font = `700 ${Math.round(width * 0.022)}px monospace`;
    context.textAlign = 'left';
    context.textBaseline = 'top';
    context.fillText('PLAY  ▸', width * 0.055, height * 0.045);
    context.textAlign = 'right';
    context.fillText(`SP  00:0${Math.floor(seconds % 10)}`, width * 0.945, height * 0.045);
    context.restore();
    return;
  }

  if (videoEffect.value !== 'glitch' || !effectContext) return;

  if (effectCanvas.width !== width || effectCanvas.height !== height) {
    effectCanvas.width = width;
    effectCanvas.height = height;
  }
  effectContext.drawImage(canvas, 0, 0);
  context.save();
  for (let i = 0; i < 7; i += 1) {
    const stripY = Math.floor(Math.random() * height);
    const stripHeight = 3 + Math.floor(Math.random() * Math.max(4, height * 0.025));
    const offset = (Math.random() - 0.5) * width * 0.12;
    context.globalAlpha = 0.72 + Math.random() * 0.2;
    context.drawImage(effectCanvas, 0, stripY, width, stripHeight, offset, stripY, width, stripHeight);
    context.globalAlpha = 0.16;
    context.fillStyle = i % 2 ? '#ff2f77' : '#32e6ff';
    context.fillRect(0, stripY, width, stripHeight);
  }
  context.restore();
}

function drawScene(seconds) {
  const width = canvas.width;
  const height = canvas.height;
  context.clearRect(0, 0, width, height);
  context.fillStyle = '#171923';
  context.fillRect(0, 0, width, height);

  if (photos.length === 0) {
    const glow = context.createRadialGradient(width / 2, height * 0.42, 0, width / 2, height * 0.42, width * 0.72);
    glow.addColorStop(0, '#302941');
    glow.addColorStop(1, '#171923');
    context.fillStyle = glow;
    context.fillRect(0, 0, width, height);
    context.fillStyle = '#d4c6ee';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = `600 ${Math.round(width * 0.055)}px "DM Sans", "Segoe UI", sans-serif`;
    context.fillText('Your story starts here', width / 2, height / 2, width * 0.8);
    emptyHint.hidden = false;
    updateTimeDisplay(0);
    return;
  }

  emptyHint.hidden = true;
  const duration = secondsPerPhoto();
  const step = duration - TRANSITION_SECONDS;
  let photoIndex = 0;
  while (photoIndex < photos.length - 1 && seconds >= photoIndex * step + duration) {
    photoIndex += 1;
  }
  let photoStart = photoIndex * step;
  let localTime = Math.max(0, seconds - photoStart);

  const progress = Math.min(1, localTime / duration);
  const photo = photos[photoIndex];
  drawPhoto(photo, progress);

  if (photoIndex < photos.length - 1 && localTime > duration - TRANSITION_SECONDS) {
    const fade = Math.min(1, (localTime - (duration - TRANSITION_SECONDS)) / TRANSITION_SECONDS);
    const nextProgress = (localTime - (duration - TRANSITION_SECONDS)) / duration;
    drawPhoto(photos[photoIndex + 1], nextProgress, fade);
  }

  drawVideoEffect(seconds);
  updateTimeDisplay(seconds);
}

function updateControls() {
  const hasPhotos = photos.length > 0;
  photoCount.textContent = String(photos.length);
  playButton.disabled = !hasPhotos || isExporting;
  scrubber.disabled = !hasPhotos || isExporting;
  exportButton.disabled = !hasPhotos || isExporting;
  for (const control of [imageInput, durationInput, aspectSelect, motionEffect, videoEffect, colorLook, contrastInput, titleInput, musicInput]) {
    control.disabled = isExporting;
  }
  photoList.querySelectorAll('button, input').forEach((control) => {
    control.disabled = isExporting;
  });
  playIcon.textContent = isPlaying ? 'Ⅱ' : '▶';
  playLabel.textContent = isPlaying ? 'Pause' : 'Preview';
}

function renderPhotoList() {
  photoList.replaceChildren();

  photos.forEach((photo, index) => {
    const item = document.createElement('li');
    item.className = 'photo-item';

    const row = document.createElement('div');
    row.className = 'photo-row';

    const thumb = document.createElement('img');
    thumb.className = 'photo-thumb';
    thumb.src = photo.url;
    thumb.alt = '';

    const details = document.createElement('div');
    details.className = 'photo-details';
    const name = document.createElement('div');
    name.className = 'photo-name';
    name.textContent = photo.name;
    const order = document.createElement('div');
    order.className = 'photo-index';
    order.textContent = `Photo ${index + 1}${photo.ready ? '' : ' · loading'}`;
    details.append(name, order);

    const actions = document.createElement('div');
    actions.className = 'photo-actions';
    actions.append(
      makeActionButton('↑', 'Move photo earlier', index === 0, () => movePhoto(index, -1)),
      makeActionButton('↓', 'Move photo later', index === photos.length - 1, () => movePhoto(index, 1)),
      makeActionButton('×', 'Remove photo', false, () => removePhoto(index), true),
    );

    row.append(thumb, details, actions);

    const caption = document.createElement('input');
    caption.className = 'caption-input';
    caption.type = 'text';
    caption.maxLength = 100;
    caption.placeholder = 'Add a caption…';
    caption.setAttribute('aria-label', `Caption for photo ${index + 1}`);
    caption.value = photo.caption;
    caption.addEventListener('input', () => {
      photo.caption = caption.value;
      if (!isPlaying && !isExporting) drawScene(currentTime);
    });

    item.append(row, caption);
    photoList.append(item);
  });

  updateControls();
  drawScene(currentTime);
}

function makeActionButton(label, title, disabled, action, isRemove = false) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `small-action${isRemove ? ' remove' : ''}`;
  button.textContent = label;
  button.title = title;
  button.setAttribute('aria-label', title);
  button.disabled = disabled;
  button.addEventListener('click', action);
  return button;
}

function addPhotos(fileList) {
  if (isExporting) return;
  const incoming = Array.from(fileList).filter((file) => file.type.startsWith('image/'));
  const slots = MAX_PHOTOS - photos.length;
  if (incoming.length > slots) {
    setStatus(`You can add up to ${MAX_PHOTOS} photos. ${slots} more ${slots === 1 ? 'slot is' : 'slots are'} available.`);
  } else if (incoming.length > 0) {
    setStatus('');
  }
  const accepted = incoming.slice(0, Math.max(0, slots));
  if (incoming.length > 0 && accepted.length === 0) return;

  for (const file of accepted) {
    const photo = {
      id: nextPhotoId++,
      name: file.name,
      caption: '',
      url: URL.createObjectURL(file),
      image: new Image(),
      ready: false,
    };
    photos.push(photo);
    photo.image.onload = () => {
      photo.ready = true;
      renderPhotoList();
    };
    photo.image.onerror = () => {
      const index = photos.indexOf(photo);
      if (index >= 0) photos.splice(index, 1);
      URL.revokeObjectURL(photo.url);
      setStatus(`Could not load "${photo.name}". Try another image file.`);
      renderPhotoList();
    };
    photo.image.src = photo.url;
  }
  renderPhotoList();
}

function movePhoto(index, offset) {
  const destination = index + offset;
  if (destination < 0 || destination >= photos.length) return;
  [photos[index], photos[destination]] = [photos[destination], photos[index]];
  renderPhotoList();
}

function removePhoto(index) {
  const [removed] = photos.splice(index, 1);
  if (removed) URL.revokeObjectURL(removed.url);
  currentTime = Math.min(currentTime, totalDuration());
  renderPhotoList();
}

function setCanvasFormat(format) {
  const [width, height] = OUTPUT_SIZES[format] || OUTPUT_SIZES.vertical;
  canvas.width = width;
  canvas.height = height;
  canvas.style.aspectRatio = `${width} / ${height}`;
  formatLabel.textContent = FORMAT_LABELS[format] || FORMAT_LABELS.vertical;
  drawScene(currentTime);
}

function pausePlayback() {
  if (isPlaying) {
    currentTime = Math.min(totalDuration(), playbackOffset + (performance.now() - playbackStartedAt) / 1000);
  }
  isPlaying = false;
  cancelAnimationFrame(animationFrame);
  musicAudio.pause();
  drawScene(currentTime);
  updateControls();
}

async function startPreview() {
  if (photos.length === 0 || isExporting) return;
  if (isPlaying) {
    pausePlayback();
    return;
  }

  if (currentTime >= totalDuration()) currentTime = 0;
  playbackOffset = currentTime;
  playbackStartedAt = performance.now();
  isPlaying = true;
  updateControls();

  if (musicUrl) {
    musicAudio.loop = true;
    if (Number.isFinite(musicAudio.duration) && musicAudio.duration > 0) {
      musicAudio.currentTime = playbackOffset % musicAudio.duration;
    }
    try {
      await musicAudio.play();
    } catch (error) {
      isPlaying = false;
      updateControls();
      setStatus(`Could not play the selected music: ${error.message}`);
      return;
    }
  }

  const tick = (now) => {
    if (!isPlaying) return;
    const duration = totalDuration();
    let elapsed = playbackOffset + (now - playbackStartedAt) / 1000;
    if (elapsed >= duration) {
      elapsed %= duration;
      playbackOffset = elapsed;
      playbackStartedAt = now;
      if (musicUrl && Number.isFinite(musicAudio.duration) && musicAudio.duration > 0) {
        musicAudio.currentTime = elapsed % musicAudio.duration;
      }
    }
    currentTime = elapsed;
    drawScene(currentTime);
    animationFrame = requestAnimationFrame(tick);
  };
  animationFrame = requestAnimationFrame(tick);
}

function createMusicCaptureTracks() {
  if (!musicUrl) return [];
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) throw new Error('This browser does not support audio recording. Try a current version of Chrome or Edge.');

  if (!musicAudioContext) {
    musicAudioContext = new AudioContextClass();
    musicDestination = musicAudioContext.createMediaStreamDestination();
    musicSource = musicAudioContext.createMediaElementSource(musicAudio);
    musicSource.connect(musicAudioContext.destination);
    musicSource.connect(musicDestination);
  }
  return musicDestination.stream.getAudioTracks();
}

async function exportVideo() {
  if (photos.length === 0) throw new Error('Add at least one photo before exporting.');
  if (!window.MediaRecorder || !canvas.captureStream) {
    throw new Error('Video export is not supported in this browser. Try a current version of Chrome or Edge.');
  }

  if (isPlaying) pausePlayback();
  const videoStream = canvas.captureStream(30);
  let recorder;
  let combinedStream;

  try {
    const audioTracks = createMusicCaptureTracks();
    if (musicUrl) {
      await musicAudioContext.resume();
      musicAudio.loop = false;
      musicAudio.currentTime = 0;
      await musicAudio.play();
    }

    combinedStream = new MediaStream([...videoStream.getVideoTracks(), ...audioTracks]);
    const mimeType = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
    ].find((type) => MediaRecorder.isTypeSupported(type));
    recorder = mimeType ? new MediaRecorder(combinedStream, {mimeType}) : new MediaRecorder(combinedStream);
  } catch (error) {
    videoStream.getTracks().forEach((track) => track.stop());
    musicAudio.pause();
    throw new Error(`Could not start video export: ${error.message}`);
  }

  const chunks = [];
  const duration = totalDuration();
  isExporting = true;
  updateControls();
  downloadLink.hidden = true;
  setStatus('Exporting your video… keep this browser tab open.');
  drawScene(0);

  await new Promise((resolve, reject) => {
    let stopped = false;
    const finish = (error) => {
      if (stopped) return;
      stopped = true;
      cancelAnimationFrame(animationFrame);
      videoStream.getTracks().forEach((track) => track.stop());
      musicAudio.pause();
      isExporting = false;
      currentTime = 0;
      drawScene(currentTime);
      updateControls();
      if (error) reject(error);
      else resolve();
    };

    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) chunks.push(event.data);
    };
    recorder.onerror = (event) => finish(new Error(`Video export failed: ${event.error?.message || 'recording error'}`));
    recorder.onstop = () => {
      const blob = new Blob(chunks, {type: recorder.mimeType || 'video/webm'});
      if (blob.size === 0) {
        finish(new Error('The exported video was empty. Try exporting again.'));
        return;
      }

      if (lastDownloadUrl) URL.revokeObjectURL(lastDownloadUrl);
      lastDownloadUrl = URL.createObjectURL(blob);
      const safeName = titleInput.value.trim().replace(/[^a-z0-9_-]+/gi, '-').replace(/^-+|-+$/g, '') || 'my-photo-story';
      downloadLink.href = lastDownloadUrl;
      downloadLink.download = `${safeName}.webm`;
      downloadLink.hidden = false;
      downloadLink.click();
      setStatus('Your video is ready. If it did not download automatically, use the download link.');
      finish();
    };

    try {
      recorder.start(250);
      const startedAt = performance.now();
      const renderNextFrame = (now) => {
        const elapsed = Math.min(duration, (now - startedAt) / 1000);
        drawScene(elapsed);
        if (elapsed >= duration) {
          recorder.stop();
          return;
        }
        animationFrame = requestAnimationFrame(renderNextFrame);
      };
      animationFrame = requestAnimationFrame(renderNextFrame);
    } catch (error) {
      finish(new Error(`Could not record video: ${error.message}`));
    }
  });
}

imageInput.addEventListener('change', () => {
  addPhotos(imageInput.files || []);
  imageInput.value = '';
});

dropZone.addEventListener('dragover', (event) => {
  event.preventDefault();
  dropZone.classList.add('drag-over');
});
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drag-over'));
dropZone.addEventListener('drop', (event) => {
  event.preventDefault();
  dropZone.classList.remove('drag-over');
  addPhotos(event.dataTransfer?.files || []);
});

durationInput.addEventListener('input', () => {
  durationOutput.value = `${durationInput.value} sec`;
  currentTime = Math.min(currentTime, totalDuration());
  drawScene(currentTime);
});

aspectSelect.addEventListener('change', () => setCanvasFormat(aspectSelect.value));
motionEffect.addEventListener('change', () => drawScene(currentTime));
videoEffect.addEventListener('change', () => drawScene(currentTime));
colorLook.addEventListener('change', () => drawScene(currentTime));
contrastInput.addEventListener('input', () => {
  contrastOutput.value = `${contrastInput.value}%`;
  drawScene(currentTime);
});

titleInput.addEventListener('input', () => {
  titleDisplay.textContent = titleInput.value.trim() || 'Your photo story';
});

musicInput.addEventListener('change', () => {
  const file = musicInput.files?.[0];
  if (!file) return;
  if (musicUrl) URL.revokeObjectURL(musicUrl);
  musicUrl = URL.createObjectURL(file);
  musicAudio.src = musicUrl;
  musicAudio.load();
  musicName.textContent = file.name;
  setStatus('Music added. It will be included in the exported video.');
});

playButton.addEventListener('click', () => {
  startPreview();
});

scrubber.addEventListener('input', () => {
  if (isPlaying) pausePlayback();
  currentTime = (Number(scrubber.value) / 1000) * totalDuration();
  drawScene(currentTime);
});

exportButton.addEventListener('click', async () => {
  isExporting = true;
  updateControls();
  setStatus('Preparing your video…');
  try {
    await exportVideo();
  } catch (error) {
    isExporting = false;
    updateControls();
    setStatus(error.message);
  }
});

window.addEventListener('beforeunload', () => {
  photos.forEach((photo) => URL.revokeObjectURL(photo.url));
  if (musicUrl) URL.revokeObjectURL(musicUrl);
  if (lastDownloadUrl) URL.revokeObjectURL(lastDownloadUrl);
});

durationOutput.value = `${durationInput.value} sec`;
contrastOutput.value = `${contrastInput.value}%`;
titleDisplay.textContent = titleInput.value;
setCanvasFormat(aspectSelect.value);
renderPhotoList();
