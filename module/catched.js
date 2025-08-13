let catchedDB;

async function openCatchedDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("CatchedDB", 1);

    request.onupgradeneeded = (event) => {
      const catchedDB = event.target.result;
      // 'caughtPokemon'이라는 이름의 객체 스토어 생성
      if (!catchedDB.objectStoreNames.contains("caughtPokemon")) {
        catchedDB.createObjectStore("caughtPokemon", { keyPath: "id" });
        console.log("caughtPokemon 객체 스토어가 생성되었습니다.");
      }
    };

    request.onsuccess = (event) => {
      resolve(event.target.result);
    };

    request.onerror = (event) => {
      console.error("데이터베이스 열기 오류:", event.target.error);
      reject(event.target.result);
    };
  });
}

// 포켓몬을 잡았을 때 호출되는 함수
function catchPokemon(pokemonId) {
  const transaction = catchedDB.transaction(["caughtPokemon"], "readwrite");
  const objectStore = transaction.objectStore("caughtPokemon");

  const pokemonData = {
    id: pokemonId,
    isCaught: true,
    caughtDate: new Date(),
  };

  const putRequest = objectStore.put(pokemonData);

  putRequest.onsuccess = () => {
    console.log(`${pokemonId}번 포켓몬 상태가 저장되었습니다.`);
    try {
      pokemonStatusAfter(pokemonId, true);
    } catch {}
  };

  putRequest.onerror = (event) => {
    console.error("데이터 저장 오류:", event.target.error);
  };
}

// 포켓몬을 놓아줄 때 호출되는 함수
function releasePokemon(pokemonId) {
  // 'caughtPokemon' 객체 스토어에 대한 'readwrite' 트랜잭션 시작
  const transaction = catchedDB.transaction(["caughtPokemon"], "readwrite");
  const objectStore = transaction.objectStore("caughtPokemon");

  // delete() 메서드를 사용하여 해당 ID의 데이터 삭제
  const deleteRequest = objectStore.delete(pokemonId);

  deleteRequest.onsuccess = () => {
    console.log(`${pokemonId}번 포켓몬이 성공적으로 놓아졌습니다.`);
    // 삭제 후 UI 업데이트 등 추가 로직을 여기에 구현
    try {
      pokemonStatusAfter(pokemonId, false);
    } catch {}
  };

  deleteRequest.onerror = (event) => {
    console.error(`포켓몬 삭제 오류: ${event.target.error}`);
  };
}

// 잡은 포켓몬 목록을 가져오는 함수
function getCaughtPokemonList() {
  return new Promise((resolve, reject) => {
    const transaction = catchedDB.transaction(["caughtPokemon"], "readonly");
    const objectStore = transaction.objectStore("caughtPokemon");
    const getAllRequest = objectStore.getAll();

    getAllRequest.onsuccess = (event) => {
      // 잡은 포켓몬 객체들의 배열을 반환
      const caughtPokemon = event.target.result;
      resolve(caughtPokemon);
    };

    getAllRequest.onerror = (event) => {
      reject(event.target.error);
    };
  });
}
