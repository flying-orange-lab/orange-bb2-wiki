// pokedex.js (최종 수정 코드)

const imageUploadInputPink = document.getElementById("imageUploadPink");
const imageUploadInputRed = document.getElementById("imageUploadRed");
const imageUploadInputForm = document.getElementById("imageUploadForm");
const progressDiv = document.getElementById("progress");

imageUploadInputPink.addEventListener("change", (event) => {
  const file = event.target.files[0];
  if (!file) {
    return;
  }

  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      splitAndStoreImage(img);
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
});

imageUploadInputRed.addEventListener("change", (event) => {
  const file = event.target.files[0];
  if (!file) {
    return;
  }

  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      splitAndStoreImage(img, "-female");
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
});

imageUploadInputForm.addEventListener("change", (event) => {
  const file = event.target.files[0];
  if (!file) {
    return;
  }

  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      splitAndStoreImageForm(img);
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
});

// canvas.toBlob()를 Promise로 감싸는 헬퍼 함수
function toBlobAsync(canvas) {
  return new Promise((resolve) => {
    canvas.toBlob(resolve, "image/png");
  });
}

/**
 * 캔버스의 특정 색상을 투명하게 만드는 함수
 * @param {CanvasRenderingContext2D} ctx - 캔버스의 2D 컨텍스트
 * @param {number} r - 투명하게 만들 색상의 빨강(Red) 값 (0-255)
 * @param {number} g - 투명하게 만들 색상의 초록(Green) 값 (0-255)
 * @param {number} b - 투명하게 만들 색상의 파랑(Blue) 값 (0-255)
 */
function makeColorTransparent(ctx, r, g, b) {
  // 캔버스 전체 픽셀 데이터를 가져옵니다.
  const imageData = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
  const data = imageData.data; // RGBA 픽셀 배열

  // 모든 픽셀을 순회하며 특정 색상과 일치하는지 확인합니다.
  for (let i = 0; i < data.length; i += 4) {
    const red = data[i];
    const green = data[i + 1];
    const blue = data[i + 2];

    // 현재 픽셀이 지정된 RGB 색상과 일치하면,
    if (red === r && green === g && blue === b) {
      // 투명도(alpha) 값을 0으로 설정합니다.
      data[i + 3] = 0;
    }
  }

  // 수정된 픽셀 데이터를 다시 캔버스에 그립니다.
  ctx.putImageData(imageData, 0, 0);
}

function isTileSolidColor(img, sx, sy, sWidth, sHeight, r, g, b) {
  const tempCanvas = document.createElement("canvas");
  const tempCtx = tempCanvas.getContext("2d");
  tempCanvas.width = sWidth;
  tempCanvas.height = sHeight;

  // 원본 이미지의 특정 영역을 임시 캔버스에 그립니다.
  tempCtx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, sWidth, sHeight);
  const imageData = tempCtx.getImageData(0, 0, sWidth, sHeight);
  const data = imageData.data;

  // 모든 픽셀을 순회하며 색상을 확인합니다.
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] !== r || data[i + 1] !== g || data[i + 2] !== b) {
      // 하나라도 다른 색상이 있으면 false를 반환합니다.
      return false;
    }
  }

  // 모든 픽셀이 동일한 색상입니다.
  return true;
}

async function splitAndStoreImage(img, extra = "") {
  console.log("분리 시작");
  const db = await openDB();

  // 1세대부터 5세대까지의 이미지 시작 위치와 높이 정보를 정의합니다.
  const generationData = [
    { gen: 1, limit: 151, startY: 31, height: 1145, numRows: Math.floor(1145 / 143) }, // 1세대 (높이 143으로 8행)
    { gen: 2, limit: 100, startY: 1207, height: 716, numRows: Math.floor(716 / 143) }, // 2세대 (높이 143으로 5행)
    { gen: 3, limit: 135, startY: 1954, height: 1002, numRows: Math.floor(1002 / 143) }, // 3세대 (높이 143으로 7행)
    { gen: 4, limit: 110, startY: 2987, height: 859, numRows: Math.floor(859 / 143) }, // 4세대 (높이 143으로 6행)
    { gen: 5, limit: 157, startY: 3877, height: 1150, numRows: Math.floor(1150 / 143) }, // 5세대 (높이 143으로 8행)
  ];

  // 총 이미지 조각의 개수를 계산합니다. (앞면/뒷면 2개씩 저장)
  const totalTiles = generationData.reduce((sum, gen) => sum + gen.numRows * 20, 0) * 2;

  const tileWidth = 64;
  const tileHeight = 143; // 헤더를 포함한 원본 타일의 높이
  const headerHeight = 15; // 잘라낼 헤더의 높이
  const croppedHeight = tileHeight - headerHeight; // 헤더 제거 후 실제 사용될 높이 (128px)
  const halfHeight = croppedHeight / 2; // 앞면/뒷면 스프라이트의 높이 (64px)
  const separator = 1;

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");

  const loadingElement = loadingOverlayEvent();

  canvas.width = tileWidth;
  // 캔버스 높이를 잘려진 절반 높이로 설정 (64px)
  canvas.height = halfHeight;

  let count = 0;
  let countMinus = 0;
  // Blob 객체와 키를 함께 저장할 배열
  const allBlobPromises = [];

  // 각 세대별 영역을 순회하며 이미지를 분할합니다.
  for (const gen of generationData) {
    const limit = gen.limit;
    let genCount = 0;
    for (let row = 0; row < gen.numRows; row++) {
      for (let col = 0; col < 20; col++) {
        genCount++;
        if (genCount > limit) {
          continue;
        }
        // 원본 이미지에서 잘라낼 영역의 좌표와 크기를 계산합니다.
        const sx = col * (tileWidth + separator) + separator;
        const sy_front = gen.startY + row * tileHeight + headerHeight;
        const sWidth = tileWidth;
        const sHeight_full = croppedHeight; // 전체 타일의 높이 (128px)

        // 포켓몬이 있는 타일이므로 count를 증가시킵니다.
        count++;

        // 중복 포켓몬 이미지 처리
        let suffix = null;
        if ([414, 415, 427, 554].includes(count)) {
          countMinus += 1;
          switch (count) {
            case 414: // 루가루암 한밤
            case 415: // 루가루암 황혼
              suffix = count - 413;
              break;
            case 427: // 스트린더 로우폼
              suffix = count - 426;
              break;
            case 554: // 대쓰여너 청색근
              suffix = count - 553;
              break;
          }
        }

        // 타일 전체가 배경색(#90b0b0)인지 확인합니다.
        if (isTileSolidColor(img, sx, sy_front, sWidth, sHeight_full, 144, 176, 176)) {
          // 배경색만 있는 타일은 건너뜁니다.
          continue;
        }

        // 이미지 키 설정
        let imageKey = String(count - countMinus).padStart(3, "0");
        if (suffix != null) {
          imageKey = `${imageKey}-${String(suffix)}`;
        }

        // --- 앞면 스프라이트 (상단 절반) ---
        const sHeight_front = halfHeight;
        ctx.drawImage(img, sx, sy_front, sWidth, sHeight_front, 0, 0, canvas.width, canvas.height);

        makeColorTransparent(ctx, 144, 176, 176);

        allBlobPromises.push(toBlobAsync(canvas).then((blob) => ({ key: "front-" + imageKey + extra, blob: blob })));

        // --- 뒷면 스프라이트 (하단 절반) ---
        const sy_back = sy_front + halfHeight;
        const sHeight_back = halfHeight;

        ctx.drawImage(img, sx, sy_back, sWidth, sHeight_back, 0, 0, canvas.width, canvas.height);

        makeColorTransparent(ctx, 144, 176, 176);

        allBlobPromises.push(toBlobAsync(canvas).then((blob) => ({ key: "back-" + imageKey + extra, blob: blob })));
      }
    }
  }

  // 모든 Blob이 생성될 때까지 기다립니다.
  const blobObjects = await Promise.all(allBlobPromises);

  // 모든 Blob이 준비되면 하나의 트랜잭션을 시작합니다.
  const transaction = db.transaction(["pokemonImages"], "readwrite");
  const objectStore = transaction.objectStore("pokemonImages");

  // 모든 put 요청을 배열에 담습니다.
  const allPutPromises = [];
  let putCount = 0;
  for (const { key, blob } of blobObjects) {
    allPutPromises.push(
      new Promise((resolve, reject) => {
        const addRequest = objectStore.put(blob, key);
        addRequest.onsuccess = () => {
          putCount++;
          // 로딩 UI 업데이트
          const progress = Math.floor((putCount / totalTiles) * 100);
          if (loadingElement.progressBarInner && loadingElement.progressPercentage) {
            loadingElement.progressBarInner.style.width = `${progress}%`;
            loadingElement.progressPercentage.textContent = `${progress}%`;
          }
          resolve();
        };
        addRequest.onerror = (e) => {
          console.error(`이미지 조각 저장 실패: ${key}`, e.target.error);
          reject(e.target.error);
        };
      })
    );
  }

  // 모든 put 요청이 완료될 때까지 기다립니다.
  await Promise.all(allPutPromises);

  loadingElement.loadingOverlay.remove();
}

async function splitAndStoreImageForm(img) {
  console.log("분리 시작(Form)");
  const db = await openDB();

  const totalTiles = 20 * 4 - 6;

  const tileWidth = 64;
  const tileHeight = 143; // 헤더를 포함한 원본 타일의 높이
  const headerHeight = 15; // 잘라낼 헤더의 높이
  const croppedHeight = tileHeight - headerHeight; // 헤더 제거 후 실제 사용될 높이 (128px)
  const halfHeight = croppedHeight / 2; // 앞면/뒷면 스프라이트의 높이 (64px)
  const separator = 1;

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");

  const loadingElement = loadingOverlayEvent();

  canvas.width = tileWidth;
  // 캔버스 높이를 잘려진 절반 높이로 설정 (64px)
  canvas.height = halfHeight;

  // Blob 객체와 키를 함께 저장할 배열
  const allBlobPromises = [];

  let count = 0;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 20; col++) {
      count++;

      let keyNum = 0;

      if ([28, 29, 30].includes(count)) {
        keyNum = 351;
        suffix_value = 27;
      } else if ([31, 32, 33].includes(count)) {
        keyNum = 386;
        suffix_value = 30;
      } else if ([38, 39, 40, 41, 42].includes(count)) {
        keyNum = 479;
        suffix_value = 37;
      } else if ([43].includes(count)) {
        keyNum = 487;
        suffix_value = 42;
      } else if ([44].includes(count)) {
        keyNum = 492;
        suffix_value = 43;
      } else if ([61].includes(count)) {
        keyNum = 555;
        suffix_value = 60;
      } else if ([68].includes(count)) {
        keyNum = 641;
        suffix_value = 67;
      } else if ([69].includes(count)) {
        keyNum = 642;
        suffix_value = 68;
      } else if ([70].includes(count)) {
        keyNum = 645;
        suffix_value = 69;
      } else if ([71, 72].includes(count)) {
        keyNum = 646;
        suffix_value = 70;
      } else if ([73].includes(count)) {
        keyNum = 647;
        suffix_value = 72;
      } else if ([74].includes(count)) {
        keyNum = 648;
        suffix_value = 73;
      }

      if (keyNum == 0) {
        continue;
      }

      let imageKey = String(keyNum) + "-" + String(count - suffix_value);

      const startY = 33;
      const sx = col * (tileWidth + separator) + separator;
      const sy_front = startY + row * tileHeight + headerHeight;
      const sWidth = tileWidth;
      // --- 앞면 스프라이트 (상단 절반) ---
      const sHeight_front = halfHeight;
      ctx.drawImage(img, sx, sy_front, sWidth, sHeight_front, 0, 0, canvas.width, canvas.height);

      makeColorTransparent(ctx, 144, 176, 176);

      allBlobPromises.push(toBlobAsync(canvas).then((blob) => ({ key: "front-" + imageKey, blob: blob })));

      // --- 뒷면 스프라이트 (하단 절반) ---
      const sy_back = sy_front + halfHeight;
      const sHeight_back = halfHeight;

      ctx.drawImage(img, sx, sy_back, sWidth, sHeight_back, 0, 0, canvas.width, canvas.height);

      makeColorTransparent(ctx, 144, 176, 176);

      allBlobPromises.push(toBlobAsync(canvas).then((blob) => ({ key: "back-" + imageKey, blob: blob })));
    }
  }

  // 모든 Blob이 생성될 때까지 기다립니다.
  const blobObjects = await Promise.all(allBlobPromises);

  // 모든 Blob이 준비되면 하나의 트랜잭션을 시작합니다.
  const transaction = db.transaction(["pokemonImages"], "readwrite");
  const objectStore = transaction.objectStore("pokemonImages");

  // 모든 put 요청을 배열에 담습니다.
  const allPutPromises = [];
  let putCount = 0;
  for (const { key, blob } of blobObjects) {
    allPutPromises.push(
      new Promise((resolve, reject) => {
        const addRequest = objectStore.put(blob, key);
        addRequest.onsuccess = () => {
          putCount++;
          // 로딩 UI 업데이트
          const progress = Math.floor((putCount / totalTiles) * 100);
          if (loadingElement.progressBarInner && loadingElement.progressPercentage) {
            loadingElement.progressBarInner.style.width = `${progress}%`;
            loadingElement.progressPercentage.textContent = `${progress}%`;
          }
          resolve();
        };
        addRequest.onerror = (e) => {
          console.error(`이미지 조각 저장 실패: ${key}`, e.target.error);
          reject(e.target.error);
        };
      })
    );
  }

  // 모든 put 요청이 완료될 때까지 기다립니다.
  await Promise.all(allPutPromises);

  loadingElement.loadingOverlay.remove();
}

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("pokemonDB", 2);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains("pokemonImages")) {
        db.createObjectStore("pokemonImages");
        console.log("Object store 'pokemonImages' was created.");
      }
    };

    request.onsuccess = (event) => {
      resolve(event.target.result);
    };

    request.onerror = (event) => {
      console.error("Failed to open IndexedDB:", event.target.error);
      reject(event.target.error);
    };
  });
}

document.getElementById("deleteDbBtn").addEventListener("click", () => {
  const request = indexedDB.deleteDatabase("pokemonDB");

  request.onsuccess = () => {
    console.log(`Database '${dbName}' deleted successfully.`);
    resolve(true);
  };

  request.onerror = (event) => {
    console.error(`Error deleting database: ${event.target.error}`);
    reject(event.target.error);
  };

  request.onblocked = () => {
    // 데이터베이스 연결이 아직 열려 있는 경우 발생합니다.
    // 다른 탭에서 해당 DB를 사용 중일 수 있으므로 사용자에게 알리는 것이 좋습니다.
    console.warn(`Database deletion blocked. Make sure all connections to '${dbName}' are closed.`);
  };
});

function loadingOverlayEvent() {
  // 로딩 오버레이 요소 생성
  const loadingOverlay = document.createElement("div");
  loadingOverlay.id = "loading-overlay";
  loadingOverlay.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(0, 0, 0, 0.7);
    color: white;
    display: flex;
    justify-content: center;
    align-items: center;
    flex-direction: column;
    font-size: 1.5em;
    z-index: 1000;
    backdrop-filter: blur(5px);
  `;

  // 로딩 텍스트 요소
  const loadingText = document.createElement("div");
  loadingText.id = "loading-text";
  loadingText.textContent = "이미지 분할 중...";
  loadingOverlay.appendChild(loadingText);

  // 로딩 진행바 요소
  const progressBar = document.createElement("div");
  progressBar.style.cssText = `
    width: 200px;
    height: 10px;
    background: #555;
    margin-top: 10px;
    border-radius: 5px;
    overflow: hidden;
  `;
  const progressBarInner = document.createElement("div");
  progressBarInner.id = "progress-bar-inner";
  progressBarInner.style.cssText = `
    width: 0%;
    height: 100%;
    background: #007BFF;
    transition: width 0.3s;
  `;
  progressBar.appendChild(progressBarInner);
  loadingOverlay.appendChild(progressBar);

  // 진행률 표시 요소
  const progressPercentage = document.createElement("div");
  progressPercentage.id = "progress-percentage";
  progressPercentage.textContent = "0%";
  progressPercentage.style.marginTop = "5px";
  loadingOverlay.appendChild(progressPercentage);

  // 로딩 오버레이를 body에 추가
  document.body.appendChild(loadingOverlay);

  const elements = {
    loadingOverlay: loadingOverlay,
    progressBarInner: progressBarInner,
    progressPercentage: progressPercentage,
  };

  return elements;
}
