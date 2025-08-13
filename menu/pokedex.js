// pokedex.js
let db;
let spriteFlag = true; // 기본은 front (true)

const pokemonSearchInput = document.getElementById("pokemonSearchInput");
const searchButton = document.getElementById("searchButton");
const searchResultsDiv = document.getElementById("searchResults");
const noResultsMessage = document.getElementById("noResultsMessage");

// Helper function to open and initialize the IndexedDB connection
async function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("pokemonDB", 2); // Use version 2 or higher if needed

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

// IndexedDB에서 이미지를 가져오는 비동기 함수
async function getImageFromIndexedDB(pokemon, isFront = true, formIndex = 0, genderFemale = false) {
  const pokemonId = pokemon.id;
  // Use the existing 'db' connection, do not open a new one
  if (!db) {
    console.error("DB 연결이 초기화되지 않았습니다.");
    return null;
  }

  return new Promise((resolve) => {
    const transaction = db.transaction(["pokemonImages"], "readonly");
    const objectStore = transaction.objectStore("pokemonImages");

    let imageKey = String(pokemonId).padStart(3, "0");
    if (isFront) {
      imageKey = "front-" + imageKey;
    } else {
      imageKey = "back-" + imageKey;
    }
    if (formIndex > 0) {
      imageKey += `-${formIndex}`;
    }
    if (genderFemale) {
      imageKey += "-female";
    }

    const getRequest = objectStore.get(imageKey);

    getRequest.onsuccess = (event) => {
      const blob = event.target.result;
      console.log(blob);
      if (blob) {
        const imageUrl = URL.createObjectURL(blob);
        resolve(imageUrl);
      } else {
        console.warn(`이미지를 찾을 수 없습니다: ${imageKey}`);
        resolve(null);
      }
    };

    getRequest.onerror = (event) => {
      console.error("이미지 가져오기 실패:", event.target.error);
      resolve(null);
    };
  });
}

function findPokemonLocations(pokemonName) {
  const locations = [];
  const lowerCasePokemonName = pokemonName.toLowerCase();

  if (typeof wildArea === "undefined") {
    console.warn("wildArea 데이터가 로드되지 않았습니다. data/wilds.js 파일을 확인해주세요.");
    return locations;
  }

  // wildArea 객체의 각 지역 순회 (예: "부채시티", "선단시티")
  for (const regionName in wildArea) {
    const regionData = wildArea[regionName];

    // 각 지역 내의 세부 조건 순회 (예: "기본", "특수날씨")
    for (const conditionKey in regionData) {
      const conditionAreas = regionData[conditionKey];

      // 각 지역 내의 Area 정보 순회 (예: "파도타기", "대단한낚싯대")
      conditionAreas.forEach((areaInfo) => {
        // 해당 Area의 encounters(조우 정보) 순회
        areaInfo.encounters.forEach((encounter) => {
          let baseName = encounter.name;
          if (baseName.startsWith("대쓰여너")) {
            baseName = "대쓰여너";
          } else if (baseName.startsWith("안농")) {
            baseName = "안농";
          }
          if (baseName.toLowerCase() === lowerCasePokemonName) {
            // 중복을 피하기 위해 이미 추가된 위치인지 확인
            const existingLocation = locations.find(
              (loc) => loc.region === regionName && loc.condition === conditionKey && loc.area === areaInfo.area
            );

            if (!existingLocation) {
              locations.push({
                region: regionName,
                condition: Object.keys(regionData).length == 1 ? "" : conditionKey,
                area: areaInfo.area,
                minLv: encounter.minLv, // 레벨 정보도 같이 전달
                maxLv: encounter.maxLv,
                rate: encounter.rate, // 출현율도 같이 전달 (원한다면)
              });
            }
          }
        });
      });
    }
  }
  return locations;
}

// 데이터를 로컬에서 가져오므로, 카드 생성 함수만 남기고 이름은 변경합니다.
async function createPokemonCard(pokemon) {
  const card = document.createElement("div");
  card.classList.add("pokemon-card-wrapper");

  // 해당 포켓몬의 등장 위치 정보를 가져옵니다.
  const pokemonLocations = findPokemonLocations(pokemon.koreanName);
  let locationHtml = "";

  if (pokemonLocations.length > 0) {
    locationHtml = '<div class="pokemon-location" onclick="event.stopPropagation();"><strong>등장 위치:</strong><br>';
    const uniqueLocations = {}; // 중복 방지를 위한 Map
    pokemonLocations.forEach((loc) => {
      const key = `${loc.region}-${loc.condition}-${loc.area}`;
      if (!uniqueLocations[key]) {
        // 이미 추가된 위치가 아니라면
        loc_condition = loc.condition ? ` - ${loc.condition}` : "";
        locationHtml += `
						 <div class="location-entry">
								 <div>${loc.region}${loc_condition}</div>
								 <div>${loc.area} (Lv. ${loc.minLv}~${loc.maxLv})</div>
						 </div>`;
        uniqueLocations[key] = true;
      }
    });
    locationHtml += "</div>";
  } else {
    locationHtml = '<div class="pokemon-location">정보 없음</div>';
  }

  // A 태그의 href 정의 (기존 로직 유지) - 이제 타입 컨테이너 클릭 시에만 사용
  // 초기 로딩 시 사용할 타입 정보
  let initialTypes = pokemon.types || [];
  if (pokemon.form && pokemon.form.length > 0) {
    initialTypes = pokemon.form[0].types || [];
  }

  // 기본 이미지 경로 설정 (폼이 있다면 첫 번째 폼의 이미지, 성별은 남성)
  let currentPokemonId = pokemon.id;
  let currentFormIndex = 0; // 현재 선택된 폼의 인덱스 (기본 0)
  let currentGenderFemale = false; // 현재 성별 상태 (false: 남성, true: 여성)

  // 폼이 있는 경우 첫 번째 폼의 정보로 초기화 (이미지 경로 결정에 폼 인덱스 사용)
  if (pokemon.form && pokemon.form.length > 0) {
    // currentImageUrl 대신 currentFormIndex를 사용
    currentFormIndex = 0;
    initialTypes = pokemon.form[0].types || []; // 초기 타입도 첫 번째 폼으로 설정
  } else {
    initialTypes = pokemon.types || []; // 폼이 없으면 기본 타입 사용
  }

  // 폼 버튼 HTML 생성
  let formButtonsHtml = "";
  if (pokemon.form && pokemon.form.length > 0) {
    formButtonsHtml = `<div class="pokemon-form-buttons">`;
    pokemon.form.forEach((form, index) => {
      // 첫 번째 폼을 기본으로 활성화
      const isActive = index === 0 ? "active" : "";
      formButtonsHtml += `<button class="form-button ${isActive}" data-form-index="${index}">${form.formName}</button>`;
    });
    formButtonsHtml += `</div>`;
  }

  // 카드 내부 HTML 구성
  card.innerHTML = `
        <div class="pokemon-card-content">
            <img class="pokemon-image" src="" alt="${pokemon.koreanName || pokemon.name}">
            <button class="gender-button male-active" data-gender="male" style="display:none;">♂</button>
            <button class="gender-button female-active" data-gender="female" style="display:none;">♀</button>
            <div class="pokemon-id">#${String(pokemon.id).padStart(3, "0")}</div>
            <div class="pokemon-name">${pokemon.koreanName || pokemon.name}</div>
            <div class="pokemon-types-container"> ${initialTypes
              .map((type) => `<span class="type-badge type-${type}">${allTypes[type] || type}</span>`)
              .join("")}
            </div>
        </div>
        ${formButtonsHtml}
        ${locationHtml}
    `;

  const imgElement = card.querySelector(".pokemon-image");
  const typesContainer = card.querySelector(".pokemon-types-container");
  const maleButton = card.querySelector('.gender-button[data-gender="male"]');
  const femaleButton = card.querySelector('.gender-button[data-gender="female"]');
  const genderButtons = [maleButton, femaleButton].filter(Boolean);

  // 이미지 업데이트 함수
  const updateImage = async (isFront, formIndex, genderFemale) => {
    const imageUrl = await getImageFromIndexedDB(pokemon, isFront, formIndex, genderFemale);
    imgElement.src = imageUrl || "";
    if (!imageUrl) {
      imgElement.classList.add("disabled");
    }
  };

  // 초기 이미지 로드
  updateImage(spriteFlag, currentFormIndex, currentGenderFemale);

  // 1. 이미지 클릭 시 앞/뒤 스프라이트 전환
  imgElement.addEventListener("click", async () => {
    spriteFlag = !spriteFlag;
    await updateImage(spriteFlag, currentFormIndex, currentGenderFemale);
  });

  // 2. 타입 컨테이너 클릭 시 상성 페이지로 이동
  typesContainer.addEventListener("click", () => {
    let currentLinkTypes = [];
    if (pokemon.form && pokemon.form.length > 0) {
      currentLinkTypes = pokemon.form[currentFormIndex].types || [];
    } else {
      currentLinkTypes = pokemon.types || [];
    }
    window.location.href = `defense.html?${currentLinkTypes.map((type) => `type=${type}`).join("&")}`;
  });

  // 3. 폼 버튼 이벤트 리스너
  if (pokemon.form && pokemon.form.length > 0) {
    const formButtonsContainer = card.querySelector(".pokemon-form-buttons");
    if (formButtonsContainer) {
      formButtonsContainer.addEventListener("click", async (event) => {
        const clickedButton = event.target.closest(".form-button");
        if (clickedButton) {
          formButtonsContainer.querySelectorAll(".form-button").forEach((btn) => btn.classList.remove("active"));
          clickedButton.classList.add("active");

          currentFormIndex = parseInt(clickedButton.dataset.formIndex);
          const selectedForm = pokemon.form[currentFormIndex];

          typesContainer.innerHTML = selectedForm.types
            .map((type) => `<span class="type-badge type-${type}">${allTypes[type] || type}</span>`)
            .join("");

          currentGenderFemale = false;
          maleButton.style.display = "none";
          femaleButton.style.display = "none";

          await updateImage(spriteFlag, currentFormIndex, currentGenderFemale);
        }
      });
    }
  }

  // 4. 성별 버튼 이벤트 리스너 및 표시 조건
  // 이미지가 로드될 때마다 성별 버튼의 존재 여부와 표시 여부를 확인
  imgElement.addEventListener("load", async () => {
    const femaleImageUrl = await getImageFromIndexedDB(pokemon, true, currentFormIndex, true, null);
    if (femaleImageUrl) {
      if (currentGenderFemale) {
        maleButton.style.display = "none";
        femaleButton.style.display = "block";
      } else {
        maleButton.style.display = "block";
        femaleButton.style.display = "none";
      }
      if (femaleImageUrl.startsWith("blob:")) {
        URL.revokeObjectURL(femaleImageUrl); // 메모리 해제
      }
    } else {
      maleButton.style.display = "none";
      femaleButton.style.display = "none";
    }
  });

  // 성별 버튼 클릭 이벤트 (남성/여성 전환)
  genderButtons.forEach((button) => {
    button.addEventListener("click", async (event) => {
      event.stopPropagation();
      const clickedGender = event.target.dataset.gender;

      if (clickedGender === "male" && !currentGenderFemale) {
        currentGenderFemale = true;
        maleButton.style.display = "none";
        femaleButton.style.display = "block";
      } else if (clickedGender === "female" && currentGenderFemale) {
        currentGenderFemale = false;
        maleButton.style.display = "block";
        femaleButton.style.display = "none";
      }

      await updateImage(spriteFlag, currentFormIndex, currentGenderFemale);
    });
  });

  return card;
}

// 검색 기능 (주요 변경 부분)
async function performSearch() {
  const searchTerm = pokemonSearchInput.value.toLowerCase().trim();
  searchResultsDiv.innerHTML = "";
  noResultsMessage.classList.add("hidden");

  if (searchTerm.length === 0) {
    return;
  }

  const filteredPokemon = pokemons.filter(
    (pokemon) => pokemon.name.toLowerCase().includes(searchTerm) || (pokemon.koreanName && pokemon.koreanName.toLowerCase().includes(searchTerm))
  );

  if (filteredPokemon.length === 0) {
    noResultsMessage.textContent = `'${searchTerm}'에 대한 검색 결과가 없습니다.`;
    noResultsMessage.classList.remove("hidden");
    return;
  }

  const displayLimit = 100;
  const cardsToDisplay = filteredPokemon.slice(0, displayLimit);

  for (const pokemon of cardsToDisplay) {
    const card = await createPokemonCard(pokemon);
    searchResultsDiv.appendChild(card);
  }

  if (filteredPokemon.length > displayLimit) {
    noResultsMessage.textContent = `총 ${filteredPokemon.length}개의 결과 중 ${displayLimit}개만 표시되었습니다.`;
    noResultsMessage.classList.remove("hidden");
  } else if (searchResultsDiv.children.length === 0 && filteredPokemon.length > 0) {
    noResultsMessage.textContent = "일부 포켓몬 정보를 불러오지 못했습니다. 데이터 파일을 확인해주세요.";
    noResultsMessage.classList.remove("hidden");
  }

  const url = new URL(window.location.href);
  url.searchParams.set("search", searchTerm);
  history.pushState(null, "", url);
}

// 이벤트 리스너 (변경 없음)
searchButton.addEventListener("click", performSearch);
pokemonSearchInput.addEventListener("keypress", (event) => {
  if (event.key === "Enter") {
    performSearch();
  }
});

// 페이지 로드 시 DB 연결 초기화
document.addEventListener("DOMContentLoaded", async () => {
  try {
    db = await openDB(); // Initialize the global db variable
    console.log("IndexedDB connection established.");

    const urlParams = new URLSearchParams(window.location.search);
    const searchUrl = urlParams.get("search");
    if (searchUrl) {
      pokemonSearchInput.value = searchUrl;
      performSearch();
    }
  } catch (error) {
    console.error("IndexedDB 초기화 실패:", error);
  }
});
