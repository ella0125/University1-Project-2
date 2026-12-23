(function () {
  "use strict";

  let p5Instance = null;

  const game = {
    state: "idle",
    level: 1,
    levelFinished: false,
    questionOpen: false,
    currentQuestion: null,
    levelQuestionCount: 0,
    totalAnswered: 0,
    totalCorrect: 0,

    questions: [],
    unusedQuestions: [],
    questionsLoaded: false,
    questionsLoading: false,
    questionsLoadError: "",

    cameraX: 0,
    worldWidth: 3000,
    groundY: 0,

    gameTime: 0,
    messageTimer: 0,

    effectTimer: 0,
    effectType: "",

    confetti: [],
    fireworks: [],

    fireworksCanvas: null,
    fireworksContext: null,
    endFireworks: [],
    endFireworksRunning: false,

    imageCache: {},
    mobileControlsVisible: false
  };

  const player = {
    x: 180,
    y: 0,
    width: 100,
    height: 125,
    vx: 0,
    vy: 0,
    speed: 5,
    jumpPower: -15,
    onGround: true,
    onPipe: false,
    enteringPipe: false,
    enterPipeTimer: 0,
    facing: 1,
    action: "idle",
    frame: 0,
    frameClock: 0
  };

  const world = {
    guardianX: 1550,
    pipeX: 2780,
    cakeX: 2820,
    fairyX: 1230
  };

  const keys = Object.create(null);
  let keyboardInputBound = false;

  let soundVolume = 0.5;
  let audioContext = null;
  let audioReady = false;
  let musicTimer = null;
  let musicPlaying = false;

  window.startP5Game = function () {
    clearEndingScreen();

    if (!p5Instance) {
      createP5Game();
      return;
    }

    resetP5GameState();
    startP5GameState();
  };

  window.resetP5Game = function () {
    /*
      修正：
      重設 p5 遊戲時同步清除上一局結局畫面、
      煙火與所有 HTML 覆蓋介面。
    */
    clearEndingScreen();
    resetP5GameState();

    if (p5Instance) {
      p5Instance.loop();
    }
  };

  function clearEndingScreen() {
    const endingScreen =
      document.getElementById(
        "ending-screen"
      );

    if (
      endingScreen
    ) {
      endingScreen.classList.remove(
        "active"
      );

      endingScreen.style.display =
        "none";
    }

    const endingTitle =
      document.getElementById(
        "ending-title"
      );

    const endingResult =
      document.getElementById(
        "ending-result"
      );

    if (
      endingTitle
    ) {
      endingTitle.textContent =
        "恭喜過關！";
    }

    if (
      endingResult
    ) {
      endingResult.innerHTML =
        "";
    }

    stopEndFireworks();

    const canvas =
      document.getElementById(
        "fireworks-layer"
      );

    if (
      canvas
    ) {
      canvas.style.display =
        "none";

      canvas.style.visibility =
        "hidden";

      const context =
        canvas.getContext(
          "2d"
        );

      if (
        context
      ) {
        context.clearRect(
          0,
          0,
          canvas.width,
          canvas.height
        );
      }
    }
  }

  function getHealth() {
    if (!window.gameData) {
      return 5;
    }

    if (
      typeof window.gameData.health !== "number" ||
      Number.isNaN(window.gameData.health)
    ) {
      window.gameData.health =
        5;
    }

    return Math.max(
      0,
      Math.min(
        5,
        window.gameData.health
      )
    );
  }

  function setHealth(value) {
    if (!window.gameData) {
      return;
    }

    window.gameData.health =
      Math.max(
        0,
        Math.min(
          5,
          Number(value)
        )
      );
  }

  function createP5Game() {
    bindGlobalKeyboardEvents();

    p5Instance =
      new p5(
        function (p) {
          p.preload =
            function () {
              preloadImages(p);
            };

          p.setup =
            function () {
              const canvas =
                p.createCanvas(
                  window.innerWidth,
                  window.innerHeight
                );

              canvas.parent(
                "p5-container"
              );

              p.pixelDensity(1);

              p.textFont(
                "Arial, Microsoft JhengHei, sans-serif"
              );

              game.groundY =
                p.height * 0.78;

              setupP5HtmlEvents();
              setupFireworksCanvas();
              resetP5GameState();
              loadQuestionsFromCSV();
            };

          p.draw =
            function () {
              if (
                window.gameState !==
                "platform"
              ) {
                return;
              }

              game.gameTime++;

              if (
                game.state === "playing" ||
                game.state === "question"
              ) {
                updateGame(p);
                drawGame(p);
              } else if (
                game.state === "idle"
              ) {
                drawWaitingScreen(p);
              }

              drawEffects(p);
            };

          p.windowResized =
            function () {
              p.resizeCanvas(
                window.innerWidth,
                window.innerHeight
              );

              game.groundY =
                p.height * 0.78;

              if (
                player.onGround &&
                !player.onPipe
              ) {
                player.y =
                  game.groundY -
                  player.height;
              }

              resizeFireworksCanvas();
            };

          p.keyPressed =
            function () {
              ensureAudio();

              if (
                isMovementKey(
                  p.keyCode,
                  p.key
                )
              ) {
                return false;
              }

              return true;
            };

          p.keyReleased =
            function () {
              return false;
            };

          p.mousePressed =
            function () {
              ensureAudio();
            };
        },
        document.createElement("div")
      );
  }

  function bindGlobalKeyboardEvents() {
    if (
      keyboardInputBound
    ) {
      return;
    }

    keyboardInputBound =
      true;

    window.addEventListener(
      "keydown",
      function (event) {
        const code =
          event.code || "";

        const key =
          event.key || "";

        const keyCode =
          typeof event.keyCode ===
          "number"
            ? event.keyCode
            : 0;

        keys[code] =
          true;

        keys[key] =
          true;

        keys[keyCode] =
          true;

        if (
          code === "ArrowLeft" ||
          key === "ArrowLeft" ||
          keyCode === 37
        ) {
          keys.ArrowLeft =
            true;

          keys[37] =
            true;
        }

        if (
          code === "ArrowRight" ||
          key === "ArrowRight" ||
          keyCode === 39
        ) {
          keys.ArrowRight =
            true;

          keys[39] =
            true;
        }

        if (
          code === "ArrowUp" ||
          key === "ArrowUp" ||
          keyCode === 38
        ) {
          keys.ArrowUp =
            true;

          keys[38] =
            true;
        }

        if (
          code === "ArrowDown" ||
          key === "ArrowDown" ||
          keyCode === 40
        ) {
          keys.ArrowDown =
            true;

          keys[40] =
            true;
        }

        if (
          code === "KeyA" ||
          key === "a" ||
          key === "A" ||
          keyCode === 65
        ) {
          keys.KeyA =
            true;

          keys.a =
            true;

          keys.A =
            true;

          keys[65] =
            true;
        }

        if (
          code === "KeyD" ||
          key === "d" ||
          key === "D" ||
          keyCode === 68
        ) {
          keys.KeyD =
            true;

          keys.d =
            true;

          keys.D =
            true;

          keys[68] =
            true;
        }

        if (
          code === "KeyW" ||
          key === "w" ||
          key === "W" ||
          keyCode === 87
        ) {
          keys.KeyW =
            true;

          keys.w =
            true;

          keys.W =
            true;

          keys[87] =
            true;
        }

        if (
          code === "KeyS" ||
          key === "s" ||
          key === "S" ||
          keyCode === 83
        ) {
          keys.KeyS =
            true;

          keys.s =
            true;

          keys.S =
            true;

          keys[83] =
            true;
        }

        if (
          code === "Space" ||
          key === " " ||
          keyCode === 32
        ) {
          keys.Space =
            true;

          keys[32] =
            true;
        }

        ensureAudio();

        if (
          isMovementKey(
            keyCode,
            key,
            code
          )
        ) {
          event.preventDefault();
        }

        if (
          (
            code === "ArrowDown" ||
            code === "KeyS" ||
            key === "ArrowDown" ||
            key === "s" ||
            key === "S" ||
            keyCode === 40 ||
            keyCode === 83
          ) &&
          game.state === "playing"
        ) {
          tryEnterPipe(
            p5Instance
          );
        }
      },
      {
        passive: false
      }
    );

    window.addEventListener(
      "keyup",
      function (event) {
        const code =
          event.code || "";

        const key =
          event.key || "";

        const keyCode =
          typeof event.keyCode ===
          "number"
            ? event.keyCode
            : 0;

        keys[code] =
          false;

        keys[key] =
          false;

        keys[keyCode] =
          false;

        if (
          code === "ArrowLeft" ||
          key === "ArrowLeft" ||
          keyCode === 37
        ) {
          keys.ArrowLeft =
            false;

          keys[37] =
            false;
        }

        if (
          code === "ArrowRight" ||
          key === "ArrowRight" ||
          keyCode === 39
        ) {
          keys.ArrowRight =
            false;

          keys[39] =
            false;
        }

        if (
          code === "ArrowUp" ||
          key === "ArrowUp" ||
          keyCode === 38
        ) {
          keys.ArrowUp =
            false;

          keys[38] =
            false;
        }

        if (
          code === "ArrowDown" ||
          key === "ArrowDown" ||
          keyCode === 40
        ) {
          keys.ArrowDown =
            false;

          keys[40] =
            false;
        }

        if (
          code === "KeyA" ||
          key === "a" ||
          key === "A" ||
          keyCode === 65
        ) {
          keys.KeyA =
            false;

          keys.a =
            false;

          keys.A =
            false;

          keys[65] =
            false;
        }

        if (
          code === "KeyD" ||
          key === "d" ||
          key === "D" ||
          keyCode === 68
        ) {
          keys.KeyD =
            false;

          keys.d =
            false;

          keys.D =
            false;

          keys[68] =
            false;
        }

        if (
          code === "KeyW" ||
          key === "w" ||
          key === "W" ||
          keyCode === 87
        ) {
          keys.KeyW =
            false;

          keys.w =
            false;

          keys.W =
            false;

          keys[87] =
            false;
        }

        if (
          code === "KeyS" ||
          key === "s" ||
          key === "S" ||
          keyCode === 83
        ) {
          keys.KeyS =
            false;

          keys.s =
            false;

          keys.S =
            false;

          keys[83] =
            false;
        }

        if (
          code === "Space" ||
          key === " " ||
          keyCode === 32
        ) {
          keys.Space =
            false;

          keys[32] =
            false;
        }
      },
      {
        passive: false
      }
    );

    window.addEventListener(
      "blur",
      clearKeyboardKeys
    );

    document.addEventListener(
      "visibilitychange",
      function () {
        if (
          document.hidden
        ) {
          clearKeyboardKeys();
        }
      }
    );
  }

  function clearKeyboardKeys() {
    Object.keys(
      keys
    ).forEach(
      function (key) {
        keys[key] =
          false;
      }
    );
  }

  function isMovementKey(
    keyCode,
    key,
    code
  ) {
    return [
      32,
      37,
      38,
      39,
      40,
      65,
      68,
      83,
      87
    ].includes(
      keyCode
    ) ||
    [
      "ArrowLeft",
      "ArrowRight",
      "ArrowUp",
      "ArrowDown",
      "a",
      "A",
      "d",
      "D",
      "w",
      "W",
      "s",
      "S",
      " "
    ].includes(
      key
    ) ||
    [
      "ArrowLeft",
      "ArrowRight",
      "ArrowUp",
      "ArrowDown",
      "KeyA",
      "KeyD",
      "KeyW",
      "KeyS",
      "Space"
    ].includes(
      code
    );
  }

  function preloadImages(p) {
    const imagePaths = [
      "背景一.png",
      "背景二.png",
      "背景三.png",
      "背景四.png",
      "管子.png",
      "管子2.png",
      "蛋糕.png"
    ];

    for (
      let i = 0;
      i <= 10;
      i++
    ) {
      imagePaths.push(
        `主角/走/${i}.png`
      );
    }

    for (
      let i = 0;
      i <= 1;
      i++
    ) {
      imagePaths.push(
        `主角/停/${i}.png`
      );
    }

    for (
      let i = 0;
      i <= 12;
      i++
    ) {
      imagePaths.push(
        `主角/跳/${i}.png`
      );
    }

    for (
      let i = 0;
      i <= 16;
      i++
    ) {
      imagePaths.push(
        `主角/攻擊/${i}.png`
      );
    }

    for (
      let level = 1;
      level <= 3;
      level++
    ) {
      const fairyMax =
        level === 2
          ? 3
          : 7;

      const thinkMax =
        level === 1
          ? 12
          : level === 2
            ? 5
            : 6;

      const clearMax =
        level === 1
          ? 12
          : level === 2
            ? 7
            : 2;

      for (
        let i = 0;
        i <= fairyMax;
        i++
      ) {
        imagePaths.push(
          `關卡/${level}/精靈/${i}.png`
        );
      }

      for (
        let i = 0;
        i <= thinkMax;
        i++
      ) {
        imagePaths.push(
          `關卡/${level}/關主/思考/${i}.png`
        );
      }

      for (
        let i = 0;
        i <= clearMax;
        i++
      ) {
        imagePaths.push(
          `關卡/${level}/關主/過關/${i}.png`
        );
      }
    }

    imagePaths.forEach(
      function (path) {
        try {
          game.imageCache[path] =
            p.loadImage(
              encodeURI(path),
              function () {},
              function () {
                game.imageCache[path] =
                  null;
              }
            );
        } catch (error) {
          game.imageCache[path] =
            null;
        }
      }
    );
  }

  function getImage(path) {
    const image =
      game.imageCache[path];

    if (
      image &&
      image.width > 0 &&
      image.height > 0
    ) {
      return image;
    }

    return null;
  }

  function setupP5HtmlEvents() {
    const mobileToggle =
      document.getElementById(
        "mobile-toggle"
      );

    if (
      mobileToggle &&
      !mobileToggle.dataset.bound
    ) {
      mobileToggle.dataset.bound =
        "true";

      mobileToggle.addEventListener(
        "click",
        function () {
          game.mobileControlsVisible =
            !game.mobileControlsVisible;

          const controls =
            document.getElementById(
              "mobile-controls"
            );

          if (
            controls
          ) {
            controls.classList.toggle(
              "show",
              game.mobileControlsVisible
            );
          }
        }
      );
    }

    document
      .querySelectorAll(
        ".touch-btn"
      )
      .forEach(
        function (button) {
          if (
            button.dataset.bound
          ) {
            return;
          }

          button.dataset.bound =
            "true";

          const key =
            button.dataset.key;

          button.addEventListener(
            "pointerdown",
            function (event) {
              event.preventDefault();

              keys[key] =
                true;

              if (
                key === "ArrowLeft"
              ) {
                keys[37] =
                  true;

                keys.ArrowLeft =
                  true;
              }

              if (
                key === "ArrowRight"
              ) {
                keys[39] =
                  true;

                keys.ArrowRight =
                  true;
              }

              if (
                key === "ArrowUp"
              ) {
                keys[38] =
                  true;

                keys.ArrowUp =
                  true;
              }

              if (
                key === "ArrowDown"
              ) {
                keys[40] =
                  true;

                keys.ArrowDown =
                  true;
              }

              if (
                key === "Space"
              ) {
                keys[32] =
                  true;

                keys.Space =
                  true;
              }

              ensureAudio();

              if (
                key === "ArrowDown" &&
                game.state ===
                  "playing"
              ) {
                tryEnterPipe(
                  p5Instance
                );
              }
            },
            {
              passive: false
            }
          );

          button.addEventListener(
            "pointerup",
            function (event) {
              event.preventDefault();

              releaseTouchKey(
                key
              );
            },
            {
              passive: false
            }
          );

          button.addEventListener(
            "pointercancel",
            function () {
              releaseTouchKey(
                key
              );
            }
          );

          button.addEventListener(
            "pointerleave",
            function () {
              releaseTouchKey(
                key
              );
            }
          );
        }
      );

    bindHintButton();
  }

  function releaseTouchKey(key) {
    keys[key] =
      false;

    if (
      key === "ArrowLeft"
    ) {
      keys[37] =
        false;

      keys.ArrowLeft =
        false;
    }

    if (
      key === "ArrowRight"
    ) {
      keys[39] =
        false;

      keys.ArrowRight =
        false;
    }

    if (
      key === "ArrowUp"
    ) {
      keys[38] =
        false;

      keys.ArrowUp =
        false;
    }

    if (
      key === "ArrowDown"
    ) {
      keys[40] =
        false;

      keys.ArrowDown =
        false;
    }

    if (
      key === "Space"
    ) {
      keys[32] =
        false;

      keys.Space =
        false;
    }
  }

  function resetP5GameState() {
    game.state =
      "idle";

    game.level =
      1;

    game.levelFinished =
      false;

    game.questionOpen =
      false;

    game.currentQuestion =
      null;

    game.levelQuestionCount =
      0;

    game.cameraX =
      0;

    game.gameTime =
      0;

    game.messageTimer =
      0;

    game.effectTimer =
      0;

    game.effectType =
      "";

    game.confetti =
      [];

    game.fireworks =
      [];

    clearKeyboardKeys();
    resetPlayerState();
    closeAllP5Dialogs();
    stopEndFireworks();
    clearEndingScreen();

    if (
      window.gameData
    ) {
      game.totalAnswered =
        Number(
          window.gameData.totalAnswered ||
          0
        );

      game.totalCorrect =
        Number(
          window.gameData.totalCorrect ||
          0
        );
    }
  }

  function startP5GameState() {
    if (
      !game.questionsLoaded
    ) {
      game.state =
        "idle";

      showP5Message(
        "正在載入題庫，請稍候……"
      );

      return;
    }

    clearEndingScreen();

    game.state =
      "playing";

    game.level =
      1;

    game.levelFinished =
      false;

    game.questionOpen =
      false;

    game.currentQuestion =
      null;

    game.levelQuestionCount =
      0;

    game.cameraX =
      0;

    game.gameTime =
      0;

    game.totalAnswered =
      0;

    game.totalCorrect =
      0;

    if (
      window.gameData
    ) {
      window.gameData.totalAnswered =
        0;

      window.gameData.totalCorrect =
        0;
    }

    game.unusedQuestions =
      shuffle(
        game.questions.slice()
      );

    setHealth(
      getHealth()
    );

    clearKeyboardKeys();
    resetPlayerState();

    showP5Message(
      "一關一關前進，幫卡比找到心愛的蛋糕吧！"
    );

    startBackgroundMusic();
  }

  function drawWaitingScreen(p) {
    p.background(
      "#2c245d"
    );

    p.push();

    p.fill(
      "#ffffff"
    );

    p.textAlign(
      p.CENTER,
      p.CENTER
    );

    p.textSize(
      Math.min(
        32,
        p.width * 0.07
      )
    );

    p.text(
      "正在準備英文冒險……",
      p.width / 2,
      p.height / 2 - 20
    );

    p.textSize(
      17
    );

    p.text(
      "題庫載入完成後會自動開始",
      p.width / 2,
      p.height / 2 + 28
    );

    p.pop();
  }

  async function loadQuestionsFromCSV() {
    if (
      game.questionsLoading
    ) {
      return;
    }

    game.questionsLoading =
      true;

    game.questionsLoaded =
      false;

    const status =
      document.getElementById(
        "loading-status"
      );

    if (
      status
    ) {
      status.textContent =
        "正在讀取 data/questions.csv……";
    }

    try {
      const response =
        await fetch(
          "data/questions.csv",
          {
            cache: "no-cache"
          }
        );

      if (
        !response.ok
      ) {
        throw new Error(
          `找不到題庫檔案，HTTP 狀態碼：${response.status}`
        );
      }

      const csvText =
        await response.text();

      const parsedQuestions =
        parseQuestionsCSV(
          csvText
        );

      if (
        parsedQuestions.length <
        10
      ) {
        throw new Error(
          `目前只有 ${parsedQuestions.length} 題，題庫至少需要 10 題。`
        );
      }

      validateQuestions(
        parsedQuestions
      );

      game.questions =
        parsedQuestions;

      game.questionsLoaded =
        true;

      game.questionsLoadError =
        "";

      if (
        status
      ) {
        status.textContent =
          `題庫載入成功，共 ${game.questions.length} 題。`;
      }

      if (
        window.gameState ===
        "platform"
      ) {
        startP5GameState();
      }
    } catch (error) {
      game.questionsLoaded =
        false;

      game.questionsLoadError =
        error.message;

      if (
        status
      ) {
        status.textContent =
          `題庫載入失敗：${error.message}`;
      }

      console.error(
        "題庫載入失敗：",
        error
      );
    } finally {
      game.questionsLoading =
        false;
    }
  }

  function validateQuestions(
    questionList
  ) {
    questionList.forEach(
      function (
        question,
        index
      ) {
        if (
          !question.q ||
          question.q.trim() ===
            ""
        ) {
          throw new Error(
            `第 ${index + 1} 題沒有題目文字。`
          );
        }

        if (
          !Array.isArray(
            question.choices
          ) ||
          question.choices.length !==
            4
        ) {
          throw new Error(
            `第 ${index + 1} 題不是四選一。`
          );
        }

        if (
          question.answer < 0 ||
          question.answer > 3 ||
          Number.isNaN(
            question.answer
          )
        ) {
          throw new Error(
            `第 ${index + 1} 題的 answer 必須是 A、B、C 或 D。`
          );
        }
      }
    );
  }

  function parseQuestionsCSV(
    csvText
  ) {
    const rows =
      [];

    let row =
      [];

    let cell =
      "";

    let insideQuotes =
      false;

    for (
      let i = 0;
      i < csvText.length;
      i++
    ) {
      const char =
        csvText[i];

      const nextChar =
        csvText[i + 1];

      if (
        char === '"' &&
        insideQuotes &&
        nextChar === '"'
      ) {
        cell +=
          '"';

        i++;
      } else if (
        char === '"'
      ) {
        insideQuotes =
          !insideQuotes;
      } else if (
        char === "," &&
        !insideQuotes
      ) {
        row.push(
          cell.trim()
        );

        cell =
          "";
      } else if (
        (
          char === "\n" ||
          char === "\r"
        ) &&
        !insideQuotes
      ) {
        if (
          char === "\r" &&
          nextChar === "\n"
        ) {
          i++;
        }

        row.push(
          cell.trim()
        );

        if (
          row.some(
            function (value) {
              return value !== "";
            }
          )
        ) {
          rows.push(
            row
          );
        }

        row =
          [];

        cell =
          "";
      } else {
        cell +=
          char;
      }
    }

    if (
      cell !== "" ||
      row.length > 0
    ) {
      row.push(
        cell.trim()
      );

      rows.push(
        row
      );
    }

    if (
      rows.length < 2
    ) {
      throw new Error(
        "questions.csv 沒有有效資料。"
      );
    }

    const headers =
      rows[0].map(
        function (header) {
          return header.trim();
        }
      );

    const answerMap = {
      A: 0,
      B: 1,
      C: 2,
      D: 3
    };

    return rows
      .slice(1)
      .map(
        function (
          values,
          rowIndex
        ) {
          const data =
            {};

          headers.forEach(
            function (
              header,
              index
            ) {
              data[header] =
                values[index] ||
                "";
            }
          );

          const answerLetter =
            String(
              data.answer ||
              ""
            )
              .trim()
              .toUpperCase();

          return {
            id: Number(
              data.id ||
              rowIndex + 1
            ),

            q:
              data.question ||
              "",

            choices: [
              data.choiceA ||
                "",
              data.choiceB ||
                "",
              data.choiceC ||
                "",
              data.choiceD ||
                ""
            ],

            answer:
              answerMap[
                answerLetter
              ],

            hintEnglish:
              data.hintEnglish ||
              "Think carefully.",

            hintChinese:
              data.hintChinese ||
              "請仔細想一想。"
          };
        }
      );
  }

  function updateGame(p) {
    if (
      game.messageTimer >
      0
    ) {
      game.messageTimer--;

      if (
        game.messageTimer <=
        0
      ) {
        hideP5Message();
      }
    }

    if (
      game.effectTimer >
      0
    ) {
      game.effectTimer--;
    } else {
      game.effectType =
        "";
    }

    updatePlayer(
      p
    );

    if (
      !game.questionOpen &&
      !game.levelFinished &&
      Math.abs(
        player.x -
        world.guardianX
      ) <= 150
    ) {
      openQuestion(
        p
      );
    }

    if (
      game.level === 3 &&
      game.levelFinished &&
      Math.abs(
        player.x -
        world.cakeX
      ) <= 100
    ) {
      winGame();
    }
  }

  function updatePlayer(p) {
    if (
      player.enteringPipe
    ) {
      updatePipeEntry(
        p
      );

      return;
    }

    const left =
      isAnyKeyPressed(
        "ArrowLeft",
        "KeyA",
        "a",
        "A",
        37,
        65
      );

    const right =
      isAnyKeyPressed(
        "ArrowRight",
        "KeyD",
        "d",
        "D",
        39,
        68
      );

    const jump =
      isAnyKeyPressed(
        "ArrowUp",
        "KeyW",
        "w",
        "W",
        38,
        87
      );

    const down =
      isAnyKeyPressed(
        "ArrowDown",
        "KeyS",
        "s",
        "S",
        40,
        83
      );

    const attack =
      isAnyKeyPressed(
        "Space",
        "KeyZ",
        "z",
        "Z",
        32
      );

    if (
      down &&
      game.state ===
        "playing" &&
      game.levelFinished &&
      !game.questionOpen &&
      !player.enteringPipe
    ) {
      tryEnterPipe(
        p
      );
    }

    if (
      player.onPipe
    ) {
      updatePlayerOnPipe(
        p,
        left,
        right,
        jump,
        attack
      );

      return;
    }

    player.vx =
      0;

    if (
      left &&
      !right
    ) {
      player.vx =
        -player.speed;

      player.facing =
        -1;
    } else if (
      right &&
      !left
    ) {
      player.vx =
        player.speed;

      player.facing =
        1;
    }

    if (
      jump &&
      player.onGround
    ) {
      player.vy =
        player.jumpPower;

      player.onGround =
        false;
    }

    const previousBottom =
      player.y +
      player.height;

    player.vy +=
      0.7;

    player.y +=
      player.vy;

    const landedOnPipe =
      checkPipeTopCollision(
        previousBottom
      );

    if (
      !landedOnPipe
    ) {
      if (
        player.y >=
        game.groundY -
        player.height
      ) {
        player.y =
          game.groundY -
          player.height;

        player.vy =
          0;

        player.onGround =
          true;
      } else {
        player.onGround =
          false;
      }
    }

    if (
      !player.onGround &&
      !player.onPipe
    ) {
      player.action =
        "jump";
    } else if (
      attack
    ) {
      player.action =
        "attack";
    } else if (
      left ||
      right
    ) {
      player.action =
        "walk";
    } else {
      player.action =
        "idle";
    }

    player.x +=
      player.vx;

    player.x =
      p.constrain(
        player.x,
        40,
        game.worldWidth -
        player.width
      );

    updateCamera(
      p
    );

    updatePlayerAnimation();
  }

  function isAnyKeyPressed() {
    const names =
      Array.from(
        arguments
      );

    return names.some(
      function (name) {
        return keys[name] ===
          true;
      }
    );
  }

  function updatePlayerOnPipe(
    p,
    left,
    right,
    jump,
    attack
  ) {
    player.vx =
      0;

    if (
      left &&
      !right
    ) {
      player.vx =
        -player.speed;

      player.facing =
        -1;
    } else if (
      right &&
      !left
    ) {
      player.vx =
        player.speed;

      player.facing =
        1;
    }

    if (
      jump
    ) {
      player.onPipe =
        false;

      player.onGround =
        false;

      player.vy =
        player.jumpPower;
    }

    if (
      attack
    ) {
      player.action =
        "attack";
    } else if (
      left ||
      right
    ) {
      player.action =
        "walk";
    } else {
      player.action =
        "idle";
    }

    player.x +=
      player.vx;

    player.x =
      p.constrain(
        player.x,
        40,
        game.worldWidth -
        player.width
      );

    const pipe =
      getPipeBounds(
        p
      );

    player.y =
      pipe.top -
      player.height;

    player.vy =
      0;

    updateCamera(
      p
    );

    updatePlayerAnimation();
  }

  function checkPipeTopCollision(
    previousBottom
  ) {
    if (
      game.level >= 3 ||
      !game.levelFinished ||
      player.enteringPipe
    ) {
      return false;
    }

    const pipe =
      getPipeBounds(
        p5Instance
      );

    const playerLeft =
      player.x;

    const playerRight =
      player.x +
      player.width;

    const currentBottom =
      player.y +
      player.height;

    const horizontalOverlap =
      playerRight >
        pipe.left &&
      playerLeft <
        pipe.right;

    const fallingOntoTop =
      previousBottom <=
        pipe.top &&
      currentBottom >=
        pipe.top &&
      player.vy >=
        0;

    if (
      horizontalOverlap &&
      fallingOntoTop
    ) {
      player.y =
        pipe.top -
        player.height;

      player.vy =
        0;

      player.onPipe =
        true;

      player.onGround =
        false;

      playPipeLandSound();

      return true;
    }

    return false;
  }

  function updateCamera(p) {
    const targetCamera =
      player.x -
      p.width *
        0.42;

    game.cameraX =
      p.lerp(
        game.cameraX,
        targetCamera,
        0.12
      );

    game.cameraX =
      p.constrain(
        game.cameraX,
        0,
        Math.max(
          0,
          game.worldWidth -
          p.width
        )
      );
  }

  function tryEnterPipe(p) {
    if (
      !game.levelFinished ||
      game.questionOpen ||
      game.level >= 3 ||
      player.enteringPipe
    ) {
      return;
    }

    const pipe =
      getPipeBounds(
        p
      );

    const playerCenterX =
      player.x +
      player.width /
        2;

    const playerBottom =
      player.y +
      player.height;

    const nearPipe =
      playerCenterX >
        pipe.left -
        70 &&
      playerCenterX <
        pipe.right +
        70;

    const nearPipeTop =
      playerBottom >=
        pipe.top -
        85 &&
      playerBottom <=
        pipe.top +
        85;

    if (
      (
        nearPipe &&
        nearPipeTop
      ) ||
      player.onPipe
    ) {
      player.x =
        world.pipeX -
        player.width /
          2;

      player.y =
        pipe.top -
        player.height;

      startPipeEntry();

      return;
    }

    showP5Message(
      "請跳到管子頂端附近，再按 ↓ 或 S 往下鑽。"
    );
  }

  function startPipeEntry() {
    const pipe =
      getPipeBounds(
        p5Instance
      );

    player.x =
      world.pipeX -
      player.width /
        2;

    player.y =
      pipe.top -
      player.height;

    player.enteringPipe =
      true;

    player.onPipe =
      false;

    player.onGround =
      false;

    player.vx =
      0;

    player.vy =
      0;

    player.enterPipeTimer =
      0;

    playPipeSound();

    showP5Message(
      "角色正在往下鑽入管子……"
    );
  }

  function updatePipeEntry(p) {
    player.vx =
      0;

    player.action =
      "idle";

    player.y +=
      3;

    player.enterPipeTimer++;

    animatePlayer(
      2,
      18
    );

    if (
      player.enterPipeTimer >=
      36
    ) {
      nextLevel(
        p
      );
    }
  }

  function updatePlayerAnimation() {
    if (
      player.action ===
      "jump"
    ) {
      animatePlayer(
        13,
        5
      );
    } else if (
      player.action ===
      "attack"
    ) {
      animatePlayer(
        17,
        4
      );
    } else if (
      player.action ===
      "walk"
    ) {
      animatePlayer(
        11,
        6
      );
    } else {
      animatePlayer(
        2,
        18
      );
    }
  }

  function animatePlayer(
    frameCount,
    speed
  ) {
    player.frameClock++;

    if (
      player.frameClock >=
      speed
    ) {
      player.frameClock =
        0;

      player.frame =
        (
          player.frame +
          1
        ) %
        frameCount;
    }
  }

  function drawGame(p) {
    drawLevelBackground(
      p
    );

    p.push();

    p.translate(
      -game.cameraX,
      0
    );

    drawGround(
      p
    );

    if (
      player.enteringPipe
    ) {
      drawCake(
        p
      );

      drawFairy(
        p
      );

      drawGuardian(
        p
      );

      drawPlayer(
        p
      );

      drawPipe(
        p
      );

      drawPipePromptOnly(
        p
      );
    } else {
      drawPipe(
        p
      );

      drawCake(
        p
      );

      drawFairy(
        p
      );

      drawGuardian(
        p
      );

      drawPlayer(
        p
      );
    }

    p.pop();

    drawHUD(
      p
    );
  }

  function drawLevelBackground(p) {
    const path =
      game.level === 1
        ? "背景二.png"
        : game.level === 2
          ? "背景三.png"
          : "背景四.png";

    const backgroundImage =
      getImage(
        path
      );

    if (
      backgroundImage
    ) {
      const scale =
        p.height /
        backgroundImage.height;

      const tileWidth =
        backgroundImage.width *
        scale;

      const offset =
        -(
          game.cameraX %
          tileWidth
        );

      for (
        let x =
          offset -
          tileWidth;
        x <
          p.width +
          tileWidth;
        x +=
          tileWidth
      ) {
        p.image(
          backgroundImage,
          x,
          0,
          tileWidth,
          p.height
        );
      }

      p.noStroke();

      p.fill(
        16,
        18,
        50,
        35
      );

      p.rect(
        0,
        0,
        p.width,
        p.height
      );
    } else {
      p.background(
        game.level === 1
          ? "#74c2dc"
          : game.level === 2
            ? "#78c99f"
            : "#ef9d7c"
      );

      drawFallbackLandscape(
        p
      );
    }
  }

  function drawFallbackLandscape(p) {
    p.noStroke();

    p.fill(
      "#f7d794"
    );

    p.rect(
      0,
      p.height *
        0.78,
      p.width,
      p.height *
        0.22
    );

    p.fill(
      "#6ab04c"
    );

    p.ellipse(
      p.width *
        0.18,
      p.height *
        0.72,
      300,
      110
    );

    p.ellipse(
      p.width *
        0.76,
      p.height *
        0.68,
      350,
      130
    );

    p.fill(
      "#ffffff"
    );

    p.ellipse(
      p.width *
        0.2,
      p.height *
        0.22,
      130,
      50
    );

    p.ellipse(
      p.width *
        0.72,
      p.height *
        0.18,
      170,
      55
    );
  }

  function drawGround(p) {
    p.noStroke();

    p.fill(
      80,
      48,
      46,
      120
    );

    p.rect(
      0,
      game.groundY,
      game.worldWidth,
      p.height -
        game.groundY
    );
  }

  function drawPlayer(p) {
    const frame =
      getPlayerFrame();

    p.push();

    p.translate(
      player.x +
        player.width /
          2,
      player.y +
        player.height /
          2
    );

    p.scale(
      -player.facing,
      1
    );

    if (
      frame
    ) {
      p.imageMode(
        p.CENTER
      );

      p.image(
        frame,
        0,
        0,
        player.width,
        player.height
      );
    } else {
      drawFallbackPlayer(
        p
      );
    }

    p.pop();

    p.imageMode(
      p.CORNER
    );
  }

  function getPlayerFrame() {
    if (
      player.action ===
      "walk"
    ) {
      const walkOrder = [
        10,
        9,
        8,
        7,
        6,
        5,
        4,
        3,
        2,
        1,
        0
      ];

      const index =
        walkOrder[
          player.frame %
            walkOrder.length
        ];

      return getImage(
        `主角/走/${index}.png`
      );
    }

    if (
      player.action ===
      "idle"
    ) {
      const index =
        player.frame %
        2;

      return getImage(
        `主角/停/${index}.png`
      );
    }

    if (
      player.action ===
      "jump"
    ) {
      const index =
        player.frame %
        13;

      return getImage(
        `主角/跳/${index}.png`
      );
    }

    if (
      player.action ===
      "attack"
    ) {
      const index =
        player.frame %
        17;

      return getImage(
        `主角/攻擊/${index}.png`
      );
    }

    return getImage(
      "主角/停/0.png"
    );
  }

  function drawFallbackPlayer(p) {
    p.noStroke();

    p.fill(
      "#ffdf9c"
    );

    p.ellipse(
      0,
      -28,
      42,
      42
    );

    p.fill(
      "#433b75"
    );

    p.ellipse(
      -9,
      -31,
      5,
      7
    );

    p.ellipse(
      9,
      -31,
      5,
      7
    );

    p.fill(
      "#e05b55"
    );

    p.rectMode(
      p.CENTER
    );

    p.rect(
      0,
      20,
      45,
      70,
      12
    );

    p.rectMode(
      p.CORNER
    );
  }

  function getPipeBounds(p) {
    const pipeWidth =
      140;

    const pipeHeight =
      150;

    const left =
      world.pipeX -
      pipeWidth /
        2;

    const right =
      world.pipeX +
      pipeWidth /
        2;

    const top =
      game.groundY -
      pipeHeight;

    const bottom =
      game.groundY;

    return {
      left,
      right,
      top,
      bottom,
      width:
        pipeWidth,
      height:
        pipeHeight
    };
  }

  function drawPipe(p) {
    if (
      !game.levelFinished ||
      game.level >= 3
    ) {
      return;
    }

    const pipeImage =
      getImage(
        "管子.png"
      );

    const pipe =
      getPipeBounds(
        p
      );

    if (
      pipeImage
    ) {
      p.image(
        pipeImage,
        pipe.left,
        pipe.top,
        pipe.width,
        pipe.height
      );
    } else {
      p.push();

      p.translate(
        world.pipeX,
        game.groundY
      );

      drawFallbackPipe(
        p
      );

      p.pop();
    }

    if (
      Math.abs(
        player.x -
        world.pipeX
      ) <
      500
    ) {
      drawPersistentTargetBubble(
        p,
        world.pipeX,
        pipe.top -
          100,
        "跳到管子頂端後，按 ↓ 或 S 往下鑽入"
      );
    }
  }

  function drawPipePromptOnly(p) {
    const pipe =
      getPipeBounds(
        p
      );

    if (
      Math.abs(
        player.x -
        world.pipeX
      ) <
      500
    ) {
      drawPersistentTargetBubble(
        p,
        world.pipeX,
        pipe.top -
          100,
        "角色正在往下鑽入管子……"
      );
    }
  }

  function drawFallbackPipe(p) {
    p.noStroke();

    const topY =
      -120;

    p.fill(
      "#38a852"
    );

    p.rect(
      -45,
      topY,
      90,
      120,
      8
    );

    p.ellipse(
      0,
      topY,
      90,
      35
    );

    p.fill(
      "#1c783d"
    );

    p.ellipse(
      0,
      topY,
      62,
      20
    );
  }

  function drawCake(p) {
    if (
      game.level !== 3 ||
      !game.levelFinished
    ) {
      return;
    }

    const cakeImage =
      getImage(
        "蛋糕.png"
      );

    const cakeWidth =
      150;

    const cakeHeight =
      130;

    const floatY =
      p.sin(
        game.gameTime *
          0.08
      ) *
      10;

    const cakeLeft =
      world.cakeX -
      cakeWidth /
        2;

    const cakeTop =
      game.groundY -
      cakeHeight -
      25 +
      floatY;

    if (
      cakeImage
    ) {
      p.image(
        cakeImage,
        cakeLeft,
        cakeTop,
        cakeWidth,
        cakeHeight
      );
    } else {
      p.push();

      p.translate(
        world.cakeX,
        game.groundY -
          145
      );

      drawFallbackCake(
        p,
        floatY
      );

      p.pop();
    }

    if (
      Math.abs(
        player.x -
        world.cakeX
      ) <
      500
    ) {
      drawPersistentTargetBubble(
        p,
        world.cakeX,
        cakeTop -
          100,
        "蛋糕在這裡！碰到蛋糕即可過關"
      );
    }
  }

  function drawFallbackCake(
    p,
    floatY
  ) {
    p.noStroke();

    p.fill(
      "#fff2df"
    );

    p.rect(
      -65,
      -25 +
        floatY,
      130,
      55,
      12
    );

    p.fill(
      "#ef6b8b"
    );

    p.rect(
      -65,
      -25 +
        floatY,
      130,
      16,
      8
    );

    p.fill(
      "#ffd85e"
    );

    p.ellipse(
      0,
      -45 +
        floatY,
      18,
      28
    );

    p.fill(
      "#ff9c4a"
    );

    p.ellipse(
      0,
      -57 +
        floatY,
      8,
      12
    );
  }

  function drawGuardian(p) {
    const guardianFrame =
      getGuardianFrame();

    p.push();

    p.translate(
      world.guardianX,
      game.groundY -
        145
    );

    if (
      guardianFrame
    ) {
      p.imageMode(
        p.CENTER
      );

      p.image(
        guardianFrame,
        0,
        65,
        150,
        170
      );
    } else {
      drawFallbackGuardian(
        p
      );
    }

    p.pop();

    p.imageMode(
      p.CORNER
    );

    if (
      !game.questionOpen &&
      !game.levelFinished &&
      Math.abs(
        player.x -
        world.guardianX
      ) <
      190
    ) {
      drawSpeechBubble(
        p,
        world.guardianX -
          20,
        game.groundY -
          270,
        260,
        75,
        "靠近我來接受英文挑戰！"
      );
    }
  }

  function getGuardianFrame() {
    const type =
      game.levelFinished
        ? "過關"
        : "思考";

    const max =
      game.levelFinished
        ? game.level === 1
          ? 12
          : game.level === 2
            ? 7
            : 2
        : game.level === 1
          ? 12
          : game.level === 2
            ? 5
            : 6;

    const index =
      Math.floor(
        game.gameTime /
          7
      ) %
      (max + 1);

    return getImage(
      `關卡/${game.level}/關主/${type}/${index}.png`
    );
  }

  function drawFallbackGuardian(p) {
    p.noStroke();

    p.fill(
      "#f3c892"
    );

    p.ellipse(
      0,
      30,
      72,
      72
    );

    p.fill(
      "#673b76"
    );

    p.rectMode(
      p.CENTER
    );

    p.rect(
      0,
      105,
      95,
      120,
      20
    );

    p.rectMode(
      p.CORNER
    );

    p.fill(
      "#ffffff"
    );

    p.ellipse(
      -17,
      25,
      9,
      12
    );

    p.ellipse(
      17,
      25,
      9,
      12
    );
  }

  function drawFairy(p) {
    const max =
      game.level === 2
        ? 3
        : 7;

    const index =
      Math.floor(
        game.gameTime /
          8
      ) %
      (max + 1);

    const fairy =
      getImage(
        `關卡/${game.level}/精靈/${index}.png`
      );

    p.push();

    p.translate(
      world.fairyX,
      game.groundY -
        155
    );

    const floatY =
      p.sin(
        game.gameTime *
          0.06
      ) *
      8;

    if (
      fairy
    ) {
      p.imageMode(
        p.CENTER
      );

      p.image(
        fairy,
        0,
        floatY,
        100,
        100
      );
    } else {
      drawFallbackFairy(
        p,
        floatY
      );
    }

    p.pop();

    p.imageMode(
      p.CORNER
    );

    if (
      !game.questionOpen &&
      Math.abs(
        player.x -
        world.guardianX
      ) <
      250
    ) {
      drawSpeechBubble(
        p,
        world.fairyX -
          175,
        game.groundY -
          315,
        250,
        75,
        game.levelFinished
          ? "恭喜過關！繼續前進吧！"
          : "需要提示時，可以靠近關主開始答題。"
      );
    }
  }

  function drawFallbackFairy(
    p,
    floatY
  ) {
    p.noStroke();

    p.fill(
      "#fff3a6"
    );

    p.ellipse(
      0,
      floatY,
      34,
      45
    );

    p.fill(
      "#8ee7ff"
    );

    p.ellipse(
      -25,
      floatY,
      38,
      22
    );

    p.ellipse(
      25,
      floatY,
      38,
      22
    );

    p.fill(
      "#272448"
    );

    p.ellipse(
      -7,
      floatY -
        5,
      4,
      6
    );

    p.ellipse(
      7,
      floatY -
        5,
      4,
      6
    );
  }

  function drawSpeechBubble(
    p,
    x,
    y,
    width,
    height,
    content
  ) {
    p.push();

    p.fill(
      255,
      255,
      255,
      240
    );

    p.stroke(
      "#4b356d"
    );

    p.strokeWeight(
      4
    );

    p.rect(
      x,
      y,
      width,
      height,
      18
    );

    p.noStroke();

    p.fill(
      "#352b59"
    );

    p.textAlign(
      p.CENTER,
      p.CENTER
    );

    p.textSize(
      16
    );

    p.textWrap(
      p.WORD
    );

    p.text(
      content,
      x + 12,
      y + 10,
      width - 24,
      height - 20
    );

    p.pop();
  }

  function drawPersistentTargetBubble(
    p,
    targetX,
    targetY,
    content
  ) {
    const bubbleWidth =
      310;

    const bubbleHeight =
      78;

    let bubbleX =
      targetX -
      bubbleWidth /
        2;

    bubbleX =
      Math.max(
        20,
        bubbleX
      );

    drawSpeechBubble(
      p,
      bubbleX,
      targetY,
      bubbleWidth,
      bubbleHeight,
      content
    );
  }

  function drawHUD(p) {
    const health =
      getHealth();

    const fullHearts =
      Math.floor(
        health
      );

    const halfHeart =
      health % 1 >=
      0.5
        ? "♥"
        : "";

    const emptyHearts =
      Math.max(
        0,
        5 -
          fullHearts -
          (
            halfHeart
              ? 1
              : 0
          )
      );

    p.push();

    p.noStroke();

    p.fill(
      25,
      20,
      60,
      205
    );

    p.rect(
      12,
      12,
      Math.min(
        p.width -
          24,
        510
      ),
      112,
      18
    );

    p.fill(
      "#ffffff"
    );

    p.textAlign(
      p.LEFT,
      p.TOP
    );

    p.textSize(
      18
    );

    p.text(
      `第 ${game.level} 關`,
      28,
      25
    );

    p.text(
      `玩家：${
        window.gameData
          ? window.gameData.playerName
          : "玩家"
      }`,
      28,
      52
    );

    p.text(
      `生命：${"♥".repeat(fullHearts)}${halfHeart}${"♡".repeat(emptyHearts)}`,
      28,
      79
    );

    p.text(
      `答對：${game.totalCorrect} / ${game.totalAnswered}`,
      270,
      25
    );

    p.text(
      `關主題目：${game.levelQuestionCount} / 2`,
      270,
      52
    );

    p.text(
      "目標：找到關主並完成答題",
      270,
      79
    );

    p.pop();
  }

  function openQuestion(p) {
    if (
      game.levelQuestionCount >=
      2
    ) {
      game.levelFinished =
        true;

      return;
    }

    if (
      game.unusedQuestions.length ===
      0
    ) {
      showP5Message(
        "題庫題目不足，無法繼續。"
      );

      return;
    }

    game.questionOpen =
      true;

    game.state =
      "question";

    game.currentQuestion =
      game.unusedQuestions.shift();

    const title =
      document.getElementById(
        "guardian-question-title"
      );

    const text =
      document.getElementById(
        "guardian-question-text"
      );

    const answers =
      document.getElementById(
        "guardian-answers"
      );

    if (
      title
    ) {
      title.textContent =
        `第 ${game.level} 關・第 ${game.levelQuestionCount + 1} 題`;
    }

    if (
      text
    ) {
      text.textContent =
        game.currentQuestion.q;
    }

    if (
      answers
    ) {
      answers.innerHTML =
        "";

      game.currentQuestion.choices.forEach(
        function (
          choice,
          index
        ) {
          const button =
            document.createElement(
              "button"
            );

          button.className =
            "guardian-answer-btn";

          button.type =
            "button";

          button.textContent =
            `${String.fromCharCode(65 + index)}. ${choice}`;

          button.addEventListener(
            "click",
            function () {
              answerQuestion(
                p,
                index
              );
            }
          );

          answers.appendChild(
            button
          );
        }
      );
    }

    const hintBox =
      document.getElementById(
        "fairy-hint-box"
      );

    if (
      hintBox
    ) {
      hintBox.style.display =
        "none";

      hintBox.innerHTML =
        "";
    }

    const panel =
      document.getElementById(
        "guardian-dialog"
      );

    if (
      panel
    ) {
      panel.classList.remove(
        "wrong-answer"
      );

      panel.classList.remove(
        "shake"
      );
    }

    showP5DialogPositions();
  }

  function showP5DialogPositions() {
    const guardianDialog =
      document.getElementById(
        "guardian-dialog"
      );

    const fairyDialog =
      document.getElementById(
        "fairy-dialog"
      );

    if (
      !guardianDialog ||
      !fairyDialog
    ) {
      return;
    }

    guardianDialog.style.display =
      "block";

    fairyDialog.style.display =
      "block";

    syncQuestionOverlays();
  }

  /*
    對話框使用與電腦相同的世界座標定位。
    手機上不使用固定 top/bottom，因此不會疊在一起。
  */
  function syncQuestionOverlays() {
    const guardianDialog =
      document.getElementById(
        "guardian-dialog"
      );

    const fairyDialog =
      document.getElementById(
        "fairy-dialog"
      );

    if (
      !guardianDialog ||
      !fairyDialog
    ) {
      return;
    }

    if (
      !game.questionOpen ||
      !game.currentQuestion
    ) {
      guardianDialog.style.display =
        "none";

      fairyDialog.style.display =
        "none";

      return;
    }

    const guardianScreenX =
      world.guardianX -
      game.cameraX;

    const guardianScreenY =
      game.groundY -
      235;

    const fairyScreenX =
      world.fairyX -
      game.cameraX;

    const fairyScreenY =
      game.groundY -
      250;

    guardianDialog.style.display =
      "block";

    fairyDialog.style.display =
      "block";

    guardianDialog.style.left =
      `${guardianScreenX}px`;

    guardianDialog.style.top =
      `${guardianScreenY}px`;

    fairyDialog.style.left =
      `${fairyScreenX}px`;

    fairyDialog.style.top =
      `${fairyScreenY}px`;
  }

  function answerQuestion(
    p,
    index
  ) {
    if (
      !game.questionOpen ||
      !game.currentQuestion
    ) {
      return;
    }

    game.totalAnswered++;

    if (
      window.gameData
    ) {
      window.gameData.totalAnswered =
        game.totalAnswered;
    }

    if (
      index ===
      game.currentQuestion.answer
    ) {
      game.totalCorrect++;

      if (
        window.gameData
      ) {
        window.gameData.totalCorrect =
          game.totalCorrect;
      }

      game.levelQuestionCount++;

      playCorrectSound();

      createConfetti(
        p
      );

      closeQuestion();

      if (
        game.levelQuestionCount >=
        2
      ) {
        game.levelFinished =
          true;

        createFireworks(
          p
        );

        showP5Message(
          game.level === 3
            ? "第三關完成！請找到蛋糕！"
            : "本關全部答對！找到管子後跳上去並按 ↓ 或 S！"
        );
      } else {
        showP5Message(
          "答對了！還有一題！"
        );
      }
    } else {
      setHealth(
        getHealth() -
        1
      );

      game.effectType =
        "wrong";

      game.effectTimer =
        60;

      playWrongSound();

      const panel =
        document.getElementById(
          "guardian-dialog"
        );

      if (
        panel
      ) {
        panel.classList.add(
          "wrong-answer"
        );

        panel.classList.add(
          "shake"
        );
      }

      showP5Message(
        "答錯了！生命 -1，請再次回答。",
        60
      );

      updateHealthHUDInDom();

      setTimeout(
        function () {
          game.effectTimer =
            0;

          game.effectType =
            "";

          if (
            panel
          ) {
            panel.classList.remove(
              "wrong-answer"
            );

            panel.classList.remove(
              "shake"
            );
          }

          hideP5Message();
        },
        1000
      );

      if (
        getHealth() <=
        0
      ) {
        setTimeout(
          function () {
            closeQuestion();
            loseGame();
          },
          1000
        );

        return;
      }

      setTimeout(
        function () {
          closeQuestion();

          setTimeout(
            function () {
              if (
                game.state ===
                  "playing" &&
                !game.levelFinished &&
                getHealth() >
                  0
              ) {
                openQuestion(
                  p
                );
              }
            },
            100
          );
        },
        1000
      );
    }
  }

  function showHint() {
    if (
      !game.currentQuestion
    ) {
      return;
    }

    const fairyHintBox =
      document.getElementById(
        "fairy-hint-box"
      );

    if (
      !fairyHintBox
    ) {
      return;
    }

    fairyHintBox.innerHTML =
      `<strong>英文提示：</strong><br>
      ${escapeHTML(
        game.currentQuestion.hintEnglish
      )}<br><br>
      <strong>中文說明：</strong><br>
      ${escapeHTML(
        game.currentQuestion.hintChinese
      )}`;

    fairyHintBox.style.display =
      "block";

    playHintSound();
  }

  let hintButtonBound =
    false;

  function bindHintButton() {
    if (
      hintButtonBound
    ) {
      return;
    }

    const button =
      document.getElementById(
        "fairy-hint-button"
      );

    if (
      !button
    ) {
      return;
    }

    hintButtonBound =
      true;

    button.addEventListener(
      "click",
      showHint
    );
  }

  function closeQuestion() {
    game.questionOpen =
      false;

    game.currentQuestion =
      null;

    game.state =
      "playing";

    closeQuestionDialogs();
  }

  function closeQuestionDialogs() {
    const guardianDialog =
      document.getElementById(
        "guardian-dialog"
      );

    const fairyDialog =
      document.getElementById(
        "fairy-dialog"
      );

    if (
      guardianDialog
    ) {
      guardianDialog.style.display =
        "none";

      guardianDialog.classList.remove(
        "wrong-answer"
      );

      guardianDialog.classList.remove(
        "shake"
      );
    }

    if (
      fairyDialog
    ) {
      fairyDialog.style.display =
        "none";
    }
  }

  function closeAllP5Dialogs() {
    closeQuestionDialogs();

    const settings =
      document.getElementById(
        "settings"
      );

    const manual =
      document.getElementById(
        "manual"
      );

    if (
      settings
    ) {
      settings.style.display =
        "none";
    }

    if (
      manual
    ) {
      manual.style.display =
        "none";
    }
  }

  function nextLevel(p) {
    game.level++;

    game.levelQuestionCount =
      0;

    game.levelFinished =
      false;

    game.questionOpen =
      false;

    game.currentQuestion =
      null;

    game.cameraX =
      0;

    game.gameTime =
      0;

    clearKeyboardKeys();

    resetPlayerState();

    playLevelSound();

    showP5Message(
      game.level === 2
        ? "第二關開始！找到第二位關主！"
        : "第三關開始！找到最後的蛋糕！"
    );
  }

  function winGame() {
    if (
      game.state === "win" ||
      game.state === "lose"
    ) {
      return;
    }

    game.state =
      "win";

    stopBackgroundMusic();

    startEndFireworks();

    const result =
      `玩家 ${
        window.gameData
          ? window.gameData.playerName
          : "玩家"
      } 成功通過三位關主的考驗！<br>
      本局共回答 ${game.totalAnswered} 題，答對 ${game.totalCorrect} 題。<br>
      剩餘生命值：${getHealth()} / 5`;

    if (
      typeof window.showEnding ===
      "function"
    ) {
      window.showEnding(
        true,
        result
      );
    }

    playWinSound();
  }

  function loseGame() {
    if (
      game.state === "win" ||
      game.state === "lose"
    ) {
      return;
    }

    game.state =
      "lose";

    stopBackgroundMusic();
    stopEndFireworks();

    if (
      typeof window.showEnding ===
      "function"
    ) {
      window.showEnding(
        false,
        `生命值已用完。<br>
        本局共回答 ${game.totalAnswered} 題，答對 ${game.totalCorrect} 題。<br>
        請重新開始挑戰。`
      );
    }

    playLoseSound();
  }

  function resetPlayerState() {
    player.x =
      180;

    player.y =
      game.groundY -
      player.height;

    player.vx =
      0;

    player.vy =
      0;

    player.onGround =
      true;

    player.onPipe =
      false;

    player.enteringPipe =
      false;

    player.enterPipeTimer =
      0;

    player.facing =
      1;

    player.action =
      "idle";

    player.frame =
      0;

    player.frameClock =
      0;
  }

  function showP5Message(
    text,
    frames = 180
  ) {
    const message =
      document.getElementById(
        "message"
      );

    if (
      !message
    ) {
      return;
    }

    message.textContent =
      text;

    message.style.display =
      "block";

    game.messageTimer =
      frames;
  }

  function hideP5Message() {
    const message =
      document.getElementById(
        "message"
      );

    if (
      message
    ) {
      message.style.display =
        "none";
    }

    game.messageTimer =
      0;
  }

  function escapeHTML(
    value
  ) {
    return String(
      value
    )
      .replaceAll(
        "&",
        "&amp;"
      )
      .replaceAll(
        "<",
        "&lt;"
      )
      .replaceAll(
        ">",
        "&gt;"
      )
      .replaceAll(
        '"',
        "&quot;"
      )
      .replaceAll(
        "'",
        "&#039;"
      );
  }

  function drawEffects(p) {
    if (
      game.messageTimer <=
      0
    ) {
      hideP5Message();
    }

    if (
      game.effectTimer >
        0 &&
      game.effectType ===
        "wrong"
    ) {
      drawThunderEffect(
        p
      );
    }

    updateConfetti(
      p
    );

    updateFireworks(
      p
    );

    syncQuestionOverlays();

    updateHealthHUDInDom();
  }

  function drawThunderEffect(p) {
    const elapsed =
      60 -
      game.effectTimer;

    const flashOne =
      elapsed >= 0 &&
      elapsed < 8;

    const flashTwo =
      elapsed >= 25 &&
      elapsed < 33;

    const flashAlpha =
      flashOne ||
      flashTwo
        ? 60
        : 8;

    p.push();

    p.noStroke();

    p.fill(
      255,
      255,
      255,
      flashAlpha
    );

    p.rect(
      0,
      0,
      p.width,
      p.height
    );

    const lightningX =
      p.width *
      0.52;

    const lightningPoints =
      [
        {
          x:
            lightningX -
            20,
          y:
            p.height *
            0.06
        },
        {
          x:
            lightningX +
            5,
          y:
            p.height *
            0.2
        },
        {
          x:
            lightningX -
            18,
          y:
            p.height *
            0.34
        },
        {
          x:
            lightningX +
            17,
          y:
            p.height *
            0.48
        },
        {
          x:
            lightningX -
            4,
          y:
            p.height *
            0.65
        },
        {
          x:
            lightningX +
            5,
          y:
            game.groundY -
            5
        }
      ];

    p.noFill();

    p.stroke(
      210,
      235,
      255,
      220
    );

    p.strokeWeight(
      13
    );

    p.beginShape();

    lightningPoints.forEach(
      function (point) {
        p.vertex(
          point.x,
          point.y
        );
      }
    );

    p.endShape();

    p.stroke(
      255,
      255,
      255,
      255
    );

    p.strokeWeight(
      5
    );

    p.beginShape();

    lightningPoints.forEach(
      function (point) {
        p.vertex(
          point.x,
          point.y
        );
      }
    );

    p.endShape();

    p.noStroke();

    p.fill(
      241,
      91,
      98,
      245
    );

    p.textAlign(
      p.CENTER,
      p.CENTER
    );

    p.textSize(
      100
    );

    p.text(
      "✕",
      p.width /
        2,
      p.height /
        2
    );

    p.pop();
  }

  function createConfetti(p) {
    for (
      let i = 0;
      i < 120;
      i++
    ) {
      game.confetti.push(
        {
          x:
            p.random(
              p.width
            ),
          y:
            p.random(
              -100,
              0
            ),
          vx:
            p.random(
              -2.5,
              2.5
            ),
          vy:
            p.random(
              2,
              6
            ),
          width:
            p.random(
              5,
              12
            ),
          height:
            p.random(
              8,
              20
            ),
          rotation:
            p.random(
              p.TWO_PI
            ),
          rotationSpeed:
            p.random(
              -0.15,
              0.15
            ),
          color:
            p.random(
              [
                "#ff4d6d",
                "#ffbe0b",
                "#3a86ff",
                "#06d6a0",
                "#8338ec",
                "#fb5607",
                "#ffffff"
              ]
            ),
          life:
            180
        }
      );
    }
  }

  function updateConfetti(p) {
    for (
      let i =
        game.confetti.length -
        1;
      i >= 0;
      i--
    ) {
      const confetti =
        game.confetti[
          i
        ];

      confetti.x +=
        confetti.vx;

      confetti.y +=
        confetti.vy;

      confetti.vy +=
        0.05;

      confetti.rotation +=
        confetti.rotationSpeed;

      confetti.life--;

      p.push();

      p.translate(
        confetti.x,
        confetti.y
      );

      p.rotate(
        confetti.rotation
      );

      p.fill(
        confetti.color
      );

      p.noStroke();

      p.rect(
        -confetti.width /
          2,
        -confetti.height /
          2,
        confetti.width,
        confetti.height,
        2
      );

      p.pop();

      if (
        confetti.life <= 0 ||
        confetti.y >
          p.height +
            40
      ) {
        game.confetti.splice(
          i,
          1
        );
      }
    }
  }

  function createFireworks(p) {
    for (
      let i = 0;
      i < 6;
      i++
    ) {
      const centerX =
        p.random(
          p.width *
            0.15,
          p.width *
            0.85
        );

      const centerY =
        p.random(
          p.height *
            0.15,
          p.height *
            0.5
        );

      for (
        let j = 0;
        j < 32;
        j++
      ) {
        const angle =
          p.random(
            p.TWO_PI
          );

        const speed =
          p.random(
            2,
            6
          );

        game.fireworks.push(
          {
            x:
              centerX,
            y:
              centerY,
            vx:
              p.cos(
                angle
              ) *
              speed,
            vy:
              p.sin(
                angle
              ) *
              speed,
            life:
              110,
            color:
              p.random(
                [
                  "#ff006e",
                  "#ffbe0b",
                  "#3a86ff",
                  "#06d6a0",
                  "#8338ec",
                  "#ffffff",
                  "#fb5607"
                ]
              )
          }
        );
      }
    }
  }

  function updateFireworks(p) {
    for (
      let i =
        game.fireworks.length -
        1;
      i >= 0;
      i--
    ) {
      const firework =
        game.fireworks[
          i
        ];

      firework.x +=
        firework.vx;

      firework.y +=
        firework.vy;

      firework.vy +=
        0.04;

      firework.life--;

      p.push();

      p.stroke(
        firework.color
      );

      p.strokeWeight(
        4
      );

      p.point(
        firework.x,
        firework.y
      );

      p.pop();

      if (
        firework.life <=
        0
      ) {
        game.fireworks.splice(
          i,
          1
        );
      }
    }
  }

  function setupFireworksCanvas() {
    let fireworksCanvas =
      document.getElementById(
        "fireworks-layer"
      );

    if (
      !fireworksCanvas
    ) {
      fireworksCanvas =
        document.createElement(
          "canvas"
        );

      fireworksCanvas.id =
        "fireworks-layer";

      const endingScreen =
        document.getElementById(
          "ending-screen"
        );

      if (
        endingScreen
      ) {
        endingScreen.insertBefore(
          fireworksCanvas,
          endingScreen.firstChild
        );
      }
    }

    game.fireworksCanvas =
      fireworksCanvas;

    game.fireworksContext =
      fireworksCanvas.getContext(
        "2d"
      );

    fireworksCanvas.style.position =
      "absolute";

    fireworksCanvas.style.inset =
      "0";

    fireworksCanvas.style.zIndex =
      "1";

    fireworksCanvas.style.display =
      "block";

    fireworksCanvas.style.pointerEvents =
      "none";

    resizeFireworksCanvas();
  }

  function resizeFireworksCanvas() {
    if (
      !game.fireworksCanvas ||
      !game.fireworksContext
    ) {
      return;
    }

    game.fireworksCanvas.width =
      window.innerWidth;

    game.fireworksCanvas.height =
      window.innerHeight;
  }

  function startEndFireworks() {
    const endingScreen =
      document.getElementById(
        "ending-screen"
      );

    if (
      !endingScreen
    ) {
      return;
    }

    setupFireworksCanvas();

    endingScreen.style.display =
      "flex";

    endingScreen.classList.add(
      "active"
    );

    game.fireworksCanvas.style.display =
      "block";

    game.fireworksCanvas.style.visibility =
      "visible";

    game.fireworksCanvas.style.opacity =
      "1";

    resizeFireworksCanvas();

    game.endFireworks =
      [];

    game.endFireworksRunning =
      true;

    createEndFireworkBurst();

    requestAnimationFrame(
      animateEndFireworks
    );
  }

  function stopEndFireworks() {
    game.endFireworksRunning =
      false;

    game.endFireworks =
      [];

    if (
      game.fireworksContext &&
      game.fireworksCanvas
    ) {
      game.fireworksContext.clearRect(
        0,
        0,
        game.fireworksCanvas.width,
        game.fireworksCanvas.height
      );
    }
  }

  function createEndFireworkBurst() {
    if (
      !game.fireworksCanvas
    ) {
      return;
    }

    const centerX =
      randomNumber(
        game.fireworksCanvas.width *
          0.15,
        game.fireworksCanvas.width *
          0.85
      );

    const centerY =
      randomNumber(
        game.fireworksCanvas.height *
          0.12,
        game.fireworksCanvas.height *
          0.55
      );

    for (
      let i = 0;
      i < 44;
      i++
    ) {
      const angle =
        Math.random() *
        Math.PI *
        2;

      const speed =
        randomNumber(
          1.5,
          5.5
        );

      game.endFireworks.push(
        {
          x:
            centerX,
          y:
            centerY,
          vx:
            Math.cos(
              angle
            ) *
            speed,
          vy:
            Math.sin(
              angle
            ) *
            speed,
          life:
            100,
          maxLife:
            100,
          color:
            [
              "#ff006e",
              "#ffbe0b",
              "#3a86ff",
              "#06d6a0",
              "#8338ec",
              "#ffffff",
              "#fb5607"
            ][
              Math.floor(
                Math.random() *
                7
              )
            ]
        }
      );
    }
  }

  function animateEndFireworks() {
    if (
      !game.endFireworksRunning
    ) {
      return;
    }

    const context =
      game.fireworksContext;

    const canvas =
      game.fireworksCanvas;

    if (
      !context ||
      !canvas
    ) {
      return;
    }

    context.clearRect(
      0,
      0,
      canvas.width,
      canvas.height
    );

    context.globalCompositeOperation =
      "source-over";

    if (
      Math.random() <
      0.045
    ) {
      createEndFireworkBurst();
    }

    for (
      let i =
        game.endFireworks.length -
        1;
      i >= 0;
      i--
    ) {
      const firework =
        game.endFireworks[
          i
        ];

      firework.x +=
        firework.vx;

      firework.y +=
        firework.vy;

      firework.vy +=
        0.035;

      firework.life--;

      const alpha =
        Math.max(
          0,
          firework.life /
            firework.maxLife
        );

      context.save();

      context.globalAlpha =
        alpha;

      context.fillStyle =
        firework.color;

      context.beginPath();

      context.arc(
        firework.x,
        firework.y,
        4,
        0,
        Math.PI *
          2
      );

      context.fill();

      context.globalAlpha =
        alpha *
        0.25;

      context.beginPath();

      context.arc(
        firework.x,
        firework.y,
        13,
        0,
        Math.PI *
          2
      );

      context.fill();

      context.restore();

      if (
        firework.life <=
        0
      ) {
        game.endFireworks.splice(
          i,
          1
        );
      }
    }

    requestAnimationFrame(
      animateEndFireworks
    );
  }

  function ensureAudio() {
    if (
      !audioContext
    ) {
      try {
        audioContext =
          new (
            window.AudioContext ||
            window.webkitAudioContext
          )();

        audioReady =
          true;
      } catch (error) {
        audioContext =
          null;

        audioReady =
          false;
      }
    }

    if (
      audioContext &&
      audioContext.state ===
        "suspended"
    ) {
      audioContext.resume();
    }
  }

  function playTone(
    frequency,
    duration,
    type = "sine",
    volume = 0.12,
    slideTo = null
  ) {
    if (
      !audioContext ||
      !audioReady ||
      soundVolume <= 0
    ) {
      return;
    }

    const oscillator =
      audioContext.createOscillator();

    const gain =
      audioContext.createGain();

    const now =
      audioContext.currentTime;

    oscillator.type =
      type;

    oscillator.frequency.setValueAtTime(
      frequency,
      now
    );

    if (
      slideTo !==
      null
    ) {
      oscillator.frequency.exponentialRampToValueAtTime(
        slideTo,
        now +
          duration
      );
    }

    gain.gain.setValueAtTime(
      soundVolume *
        volume,
      now
    );

    gain.gain.exponentialRampToValueAtTime(
      0.001,
      now +
        duration
    );

    oscillator.connect(
      gain
    );

    gain.connect(
      audioContext.destination
    );

    oscillator.start(
      now
    );

    oscillator.stop(
      now +
        duration +
        0.03
    );
  }

  function startBackgroundMusic() {
    if (
      musicPlaying
    ) {
      return;
    }

    ensureAudio();

    if (
      !audioContext ||
      !audioReady
    ) {
      return;
    }

    musicPlaying =
      true;

    const playMusicPhrase =
      function () {
        if (
          !musicPlaying
        ) {
          return;
        }

        const notes =
          [
            261.63,
            329.63,
            392.0,
            329.63,
            293.66,
            349.23,
            440.0,
            349.23
          ];

        notes.forEach(
          function (
            note,
            index
          ) {
            setTimeout(
              function () {
                if (
                  musicPlaying
                ) {
                  playTone(
                    note,
                    0.18,
                    "triangle",
                    0.035
                  );
                }
              },
              index *
                230
            );
          }
        );
      };

    playMusicPhrase();

    musicTimer =
      setInterval(
        playMusicPhrase,
        1840
      );
  }

  function stopBackgroundMusic() {
    musicPlaying =
      false;

    if (
      musicTimer
    ) {
      clearInterval(
        musicTimer
      );

      musicTimer =
        null;
    }
  }

  function playCorrectSound() {
    ensureAudio();

    playTone(
      523.25,
      0.12,
      "sine",
      0.15,
      659.25
    );

    setTimeout(
      function () {
        playTone(
          659.25,
          0.12,
          "sine",
          0.15,
          783.99
        );
      },
      100
    );

    setTimeout(
      function () {
        playTone(
          783.99,
          0.2,
          "sine",
          0.18,
          1046.5
        );
      },
      200
    );
  }

  function playWrongSound() {
    ensureAudio();

    playTone(
      320,
      0.35,
      "sawtooth",
      0.16,
      90
    );

    setTimeout(
      function () {
        playTone(
          100,
          0.22,
          "square",
          0.1,
          55
        );
      },
      180
    );
  }

  function playHintSound() {
    ensureAudio();

    playTone(
      660,
      0.12,
      "sine",
      0.1,
      880
    );
  }

  function playPipeLandSound() {
    ensureAudio();

    playTone(
      330,
      0.1,
      "triangle",
      0.12,
      440
    );
  }

  function playPipeSound() {
    ensureAudio();

    playTone(
      220,
      0.25,
      "triangle",
      0.13,
      660
    );
  }

  function playLevelSound() {
    ensureAudio();

    playTone(
      392,
      0.12,
      "triangle",
      0.12,
      523.25
    );

    setTimeout(
      function () {
        playTone(
          523.25,
          0.16,
          "triangle",
          0.12,
          783.99
        );
      },
      130
    );
  }

  function playWinSound() {
    ensureAudio();

    const notes =
      [
        523.25,
        659.25,
        783.99,
        1046.5,
        1318.51
      ];

    notes.forEach(
      function (
        note,
        index
      ) {
        setTimeout(
          function () {
            playTone(
              note,
              0.2,
              "sine",
              0.16
            );
          },
          index *
            130
        );
      }
    );
  }

  function playLoseSound() {
    ensureAudio();

    playTone(
      440,
      0.35,
      "sawtooth",
      0.14,
      220
    );

    setTimeout(
      function () {
        playTone(
          330,
          0.4,
          "sawtooth",
          0.15,
          110
        );
      },
      360
    );

    setTimeout(
      function () {
        playTone(
          110,
          0.7,
          "triangle",
          0.18,
          55
        );
      },
      760
    );
  }

  function updateHealthHUDInDom() {
    const healthElement =
      document.getElementById(
        "hud-health"
      );

    const healthNumberElement =
      document.getElementById(
        "hud-health-number"
      );

    const health =
      getHealth();

    const fullHearts =
      Math.floor(
        health
      );

    const halfHeart =
      health % 1 >=
      0.5
        ? "♥"
        : "";

    const emptyHearts =
      Math.max(
        0,
        5 -
          fullHearts -
          (
            halfHeart
              ? 1
              : 0
          )
      );

    if (
      healthElement
    ) {
      healthElement.textContent =
        "♥".repeat(
          fullHearts
        ) +
        halfHeart +
        "♡".repeat(
          emptyHearts
        );
    }

    if (
      healthNumberElement
    ) {
      healthNumberElement.textContent =
        String(
          health
        );
    }
  }

  function shuffle(array) {
    for (
      let i =
        array.length -
        1;
      i > 0;
      i--
    ) {
      const j =
        Math.floor(
          Math.random() *
            (
              i +
              1
            )
        );

      [
        array[i],
        array[j]
      ] =
        [
          array[j],
          array[i]
        ];
    }

    return array;
  }

  function randomNumber(
    min,
    max
  ) {
    return (
      Math.random() *
        (
          max -
          min
        ) +
      min
    );
  }

  document.addEventListener(
    "DOMContentLoaded",
    function () {
      bindHintButton();
    }
  );
})();