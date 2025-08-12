// wilds_display.js

document.addEventListener("DOMContentLoaded", () => {
  const wildsInfoSection = document.getElementById("wildsInfoSection");

  // 포켓몬 한글 이름 매핑 함수 (pokedex.js 또는 data.js에 pokemon_names_ko 등의 데이터가 있다면 활용)
  // 여기서는 간단히 영어 이름을 그대로 사용하거나, pokedex.js의 getPokemonKoreanName을 가져옴.
  // pokedex.js가 로드되어 있다면, 전역에 `pokemons` 배열이 존재합니다.
  const getPokemonKoreanName = (englishName) => {
    if (typeof pokemons !== "undefined" && pokemons.length > 0) {
      const pokemon = pokemons.find((p) => p.name === englishName);
      return pokemon ? pokemon.koreanName : englishName.charAt(0).toUpperCase() + englishName.slice(1);
    }
    return englishName.charAt(0).toUpperCase() + englishName.slice(1);
  };

  function renderWildsInfo() {
    if (typeof wildArea === "undefined") {
      wildsInfoSection.innerHTML = '<p style="color: red;">야생 포켓몬 데이터를 불러올 수 없습니다. data/wilds.js 파일을 확인해주세요.</p>';
      return;
    }

    wildsInfoSection.innerHTML = ""; // 기존 내용 초기화

    // 각 지역 (부채시티, 선단시티 등) 순회
    for (const regionName in wildArea) {
      const regionData = wildArea[regionName];

      const regionDiv = document.createElement("div");
      regionDiv.classList.add("region-section");

      const regionHeader = document.createElement("div");
      regionHeader.classList.add("region-header");
      regionHeader.innerHTML = `${regionName} <span class="arrow">&#9654;</span>`; // 오른쪽 화살표
      regionDiv.appendChild(regionHeader);

      const regionContent = document.createElement("div");
      regionContent.classList.add("region-content"); // 기본적으로 숨겨짐

      regionDiv.appendChild(regionContent);
      wildsInfoSection.appendChild(regionDiv);

      // 헤더 클릭 이벤트 (펼치기/접기)
      regionHeader.addEventListener("click", () => {
        // regionContent.classList.toggle('expanded');
        // regionHeader.classList.toggle('expanded');
        const isExpanded = regionContent.classList.contains("expanded");

        // 펼치기/접기 애니메이션 처리
        regionHeader.classList.toggle("expanded");
        if (isExpanded) {
          // 접을 때
          regionContent.style.maxHeight = "0";
          regionContent.classList.remove("expanded");
        } else {
          // 펼칠 때
          regionContent.classList.add("expanded");
          // 콘텐츠가 펼쳐진 상태 (transition 전)에서 실제 높이 계산
          regionContent.style.maxHeight = regionContent.scrollHeight + "px";

          // 스크롤 기능 추가: 클릭된 헤더가 화면 상단으로 오도록 스크롤
          // 콘텐츠 펼침 애니메이션이 끝난 후 스크롤되도록 지연 시간을 줍니다.
          regionHeader.scrollIntoView({
            behavior: "smooth", // 부드러운 스크롤
            block: "start", // 요소의 시작 부분이 뷰포트의 시작 부분(상단)에 오도록
          });
        }
      });

      const subConditions = Object.keys(regionData);

      if (subConditions.length > 1) {
        // 세부 조건이 1개 이상이면 버튼 생성
        const buttonContainer = document.createElement("div");
        buttonContainer.classList.add("sub-condition-buttons");
        regionContent.appendChild(buttonContainer);

        subConditions.forEach((conditionKey) => {
          const button = document.createElement("button");
          button.classList.add("sub-condition-button");
          button.textContent = conditionKey;
          buttonContainer.appendChild(button);

          button.addEventListener("click", (event) => {
            // 모든 버튼의 active 클래스 제거
            buttonContainer.querySelectorAll(".sub-condition-button").forEach((btn) => {
              btn.classList.remove("active");
            });
            // 클릭된 버튼에 active 클래스 추가
            event.target.classList.add("active");

            // 해당 조건의 테이블만 렌더링
            renderEncounterTable(regionContent, regionData[conditionKey]);
          });
        });
        // 기본으로 첫 번째 세부 조건의 내용을 표시
        if (subConditions.length > 0) {
          const firstButton = buttonContainer.querySelector(".sub-condition-button");
          if (firstButton) {
            firstButton.classList.add("active"); // 첫 번째 버튼 활성화
            renderEncounterTable(regionContent, regionData[subConditions[0]]);
          }
        }
      } else if (subConditions.length === 1) {
        // 세부 조건이 1개뿐이면 버튼 없이 바로 테이블 렌더링
        renderEncounterTable(regionContent, regionData[subConditions[0]]);
      }
    }
  }

  function renderEncounterTable(container, encountersDataArray) {
    // 기존 테이블 제거
    container.querySelectorAll(".wild-encounter-table").forEach((table) => table.remove());

    const table = document.createElement("table");
    table.classList.add("wild-encounter-table");

    // 테이블 헤더
    table.innerHTML = `
            <thead>
                <tr>
                    <th style="width: 40%;">이름</th>
                    <th style="width: 20%;">최소 Lv</th>
                    <th style="width: 20%;">최대 Lv</th>
                    <th style="width: 20%;">출현율</th>
                </tr>
            </thead>
            <tbody></tbody>
        `;
    const tbody = table.querySelector("tbody");

    encountersDataArray.forEach((areaInfo) => {
      // Area 헤더 (4칸 병합)
      const areaHeaderRow = document.createElement("tr");
      areaHeaderRow.innerHTML = `<td colspan="4" class="area-header">${areaInfo.area}</td>`;
      tbody.appendChild(areaHeaderRow);

      // 각 포켓몬 조우 정보
      areaInfo.encounters.forEach((encounter) => {
        const pokemonRow = document.createElement("tr");
        pokemonRow.innerHTML = `
                    <td>${getPokemonKoreanName(encounter.name)}</td>
                    <td>${encounter.minLv}</td>
                    <td>${encounter.maxLv}</td>
                    <td>${encounter.rate}%</td>
                `;
        tbody.appendChild(pokemonRow);
      });
    });

    container.appendChild(table);
  }

  renderWildsInfo(); // 페이지 로드 시 정보 렌더링
});
