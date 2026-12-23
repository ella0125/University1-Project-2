(function () {
  "use strict";

  let scene;
  let camera;
  let renderer;
  let clock;

  let threeContainer;
  let threeMessageElement;
  let findCakeButton;
  let healthElement;
  let healthNumberElement;
  let objectiveElement;
  let playerNameElement;
  let mobileControlsElement;

  let kitchenGroup;
  let forkGroup;
  let floorMesh;
  let refrigerator;
  let player;
  let pet;
  let playerNameSprite;

  let animationFrameId = null;

  let threeGameStarted = false;
  let threeGamePaused = false;
  let canFindCake = false;

  let forkSpawnTimer = 0;
  let messageTimer = 0;
  let invincibleTimer = 0;
  let walkTime = 0;

  let targetPoint = null;

  const keys = Object.create(null);
  const touchKeys = Object.create(null);

  let pointerDown = false;
  let pointerMoved = false;
  let lastPointerX = 0;
  let lastPointerY = 0;

  let cameraYaw = Math.PI * 0.25;
  let cameraPitch = THREE.MathUtils.degToRad(42);
  let cameraDistance = 62;

  const WORLD_WIDTH = 150;
  const WORLD_DEPTH = 110;
  const REFRIGERATOR_POSITION =
    new THREE.Vector3(52, 0, 0);

  const PLAYER_START_POSITION =
    new THREE.Vector3(-42, 0, 25);

  function cacheElements() {
    threeContainer =
      document.getElementById("three-container");

    threeMessageElement =
      document.getElementById("three-message");

    findCakeButton =
      document.getElementById("find-cake-button");

    healthElement =
      document.getElementById("hud-health");

    healthNumberElement =
      document.getElementById("hud-health-number");

    objectiveElement =
      document.getElementById("hud-objective");

    playerNameElement =
      document.getElementById("hud-player-name");

    mobileControlsElement =
      document.getElementById(
        "three-mobile-controls"
      );
  }

  window.startThreeGame = function () {
    cacheElements();

    if (!scene) {
      createThreeScene();
      bindThreeEvents();
    }

    resetThreeWorld();

    threeGameStarted = true;
    threeGamePaused = false;

    if (
      mobileControlsElement &&
      window.matchMedia("(pointer: coarse)").matches
    ) {
      mobileControlsElement.classList.add(
        "active"
      );
    }

    updateHealthHUD();

    showThreeMessage(
      "在廚房中尋找冰箱，小心從天而降的叉子！",
      320
    );
  };

  window.resetThreeGame = function () {
    threeGameStarted = false;
    threeGamePaused = false;
    canFindCake = false;
    targetPoint = null;
    forkSpawnTimer = 0;
    invincibleTimer = 0;

    clearForks();

    if (player) {
      player.group.position.copy(
        PLAYER_START_POSITION
      );

      player.group.rotation.y = 0;
      player.group.visible = true;
    }

    if (pet) {
      pet.group.position.set(
        -52,
        5,
        36
      );
    }

    if (findCakeButton) {
      hideFindCakeButton();
    }

    if (threeMessageElement) {
      threeMessageElement.classList.remove(
        "show"
      );
    }

    if (mobileControlsElement) {
      mobileControlsElement.classList.remove(
        "active"
      );
    }

    if (window.gameData) {
      window.gameData.health = 5;
    }

    updateHealthHUD();
  };

  function createThreeScene() {
    clock = new THREE.Clock();

    scene = new THREE.Scene();
    scene.background =
      new THREE.Color(0x9ddcf0);

    scene.fog =
      new THREE.Fog(
        0x9ddcf0,
        100,
        260
      );

    camera =
      new THREE.PerspectiveCamera(
        48,
        window.innerWidth /
          window.innerHeight,
        0.1,
        500
      );

    renderer =
      new THREE.WebGLRenderer({
        antialias: true,
        alpha: false
      });

    renderer.setPixelRatio(
      Math.min(
        window.devicePixelRatio || 1,
        2
      )
    );

    renderer.setSize(
      window.innerWidth,
      window.innerHeight
    );

    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type =
      THREE.PCFSoftShadowMap;

    threeContainer.innerHTML = "";
    threeContainer.appendChild(
      renderer.domElement
    );

    const hemisphereLight =
      new THREE.HemisphereLight(
        0xffffff,
        0x6a5b75,
        2.2
      );

    scene.add(
      hemisphereLight
    );

    const sunlight =
      new THREE.DirectionalLight(
        0xffffff,
        3.2
      );

    sunlight.position.set(
      35,
      90,
      40
    );

    sunlight.castShadow = true;

    sunlight.shadow.mapSize.width =
      2048;

    sunlight.shadow.mapSize.height =
      2048;

    sunlight.shadow.camera.left =
      -110;

    sunlight.shadow.camera.right =
      110;

    sunlight.shadow.camera.top =
      100;

    sunlight.shadow.camera.bottom =
      -100;

    sunlight.shadow.camera.near =
      1;

    sunlight.shadow.camera.far =
      260;

    scene.add(
      sunlight
    );

    kitchenGroup =
      new THREE.Group();

    forkGroup =
      new THREE.Group();

    scene.add(
      kitchenGroup
    );

    scene.add(
      forkGroup
    );

    createKitchen();
    createPlayer();
    createPet();

    window.addEventListener(
      "resize",
      handleResize
    );

    animate();
  }

  function createKitchen() {
    const floorMaterial =
      new THREE.MeshStandardMaterial({
        color: 0xf5d7a1,
        roughness: 0.85
      });

    floorMesh =
      new THREE.Mesh(
        new THREE.BoxGeometry(
          WORLD_WIDTH,
          1,
          WORLD_DEPTH
        ),
        floorMaterial
      );

    floorMesh.position.set(
      0,
      -0.5,
      0
    );

    floorMesh.receiveShadow = true;
    floorMesh.userData.isKitchenFloor =
      true;

    kitchenGroup.add(
      floorMesh
    );

    const tileA =
      new THREE.MeshStandardMaterial({
        color: 0xffeac5,
        roughness: 0.9
      });

    const tileB =
      new THREE.MeshStandardMaterial({
        color: 0xf7cfa0,
        roughness: 0.9
      });

    const tileSize = 10;

    for (
      let x = -WORLD_WIDTH / 2;
      x < WORLD_WIDTH / 2;
      x += tileSize
    ) {
      for (
        let z = -WORLD_DEPTH / 2;
        z < WORLD_DEPTH / 2;
        z += tileSize
      ) {
        const tile =
          new THREE.Mesh(
            new THREE.BoxGeometry(
              tileSize - 0.25,
              0.08,
              tileSize - 0.25
            ),
            (
              (
                x / tileSize +
                z / tileSize
              ) %
                2 ===
              0
            )
              ? tileA
              : tileB
          );

        tile.position.set(
          x + tileSize / 2,
          0.04,
          z + tileSize / 2
        );

        tile.receiveShadow = true;
        tile.userData.isKitchenFloor =
          true;

        kitchenGroup.add(
          tile
        );
      }
    }

    createWall(
      0,
      7,
      -WORLD_DEPTH / 2,
      WORLD_WIDTH,
      14,
      2,
      0xb6e2e8
    );

    createWall(
      0,
      7,
      WORLD_DEPTH / 2,
      WORLD_WIDTH,
      14,
      2,
      0xb6e2e8
    );

    createWall(
      -WORLD_WIDTH / 2,
      7,
      0,
      2,
      14,
      WORLD_DEPTH,
      0xb6e2e8
    );

    createWall(
      WORLD_WIDTH / 2,
      7,
      0,
      2,
      14,
      WORLD_DEPTH,
      0xb6e2e8
    );

    createCounter(
      -18,
      4,
      -35,
      48,
      8,
      9,
      0xd48669
    );

    createCounter(
      18,
      4,
      -35,
      48,
      8,
      9,
      0xd48669
    );

    createCounter(
      -42,
      4,
      -10,
      8,
      8,
      42,
      0xd48669
    );

    createTable(
      8,
      0,
      18
    );

    createChair(
      -4,
      0,
      18,
      0
    );

    createChair(
      20,
      0,
      18,
      Math.PI
    );

    createChair(
      8,
      0,
      7,
      Math.PI / 2
    );

    createChair(
      8,
      0,
      29,
      -Math.PI / 2
    );

    createStove(
      35,
      0,
      -35
    );

    refrigerator =
      createRefrigerator(
        REFRIGERATOR_POSITION.x,
        REFRIGERATOR_POSITION.y,
        REFRIGERATOR_POSITION.z
      );

    createKitchenDecorations();
  }

  function createWall(
    x,
    y,
    z,
    width,
    height,
    depth,
    color
  ) {
    const wall =
      new THREE.Mesh(
        new THREE.BoxGeometry(
          width,
          height,
          depth
        ),
        new THREE.MeshStandardMaterial({
          color,
          roughness: 0.9
        })
      );

    wall.position.set(
      x,
      y,
      z
    );

    wall.receiveShadow = true;
    wall.castShadow = true;

    kitchenGroup.add(
      wall
    );
  }

  function createCounter(
    x,
    y,
    z,
    width,
    height,
    depth,
    color
  ) {
    const group =
      new THREE.Group();

    const body =
      new THREE.Mesh(
        new THREE.BoxGeometry(
          width,
          height,
          depth
        ),
        new THREE.MeshStandardMaterial({
          color,
          roughness: 0.75
        })
      );

    body.position.y =
      height / 2;

    body.castShadow = true;
    body.receiveShadow = true;

    group.add(
      body
    );

    const top =
      new THREE.Mesh(
        new THREE.BoxGeometry(
          width + 0.5,
          1.2,
          depth + 0.5
        ),
        new THREE.MeshStandardMaterial({
          color: 0xfff2d5,
          roughness: 0.45
        })
      );

    top.position.y =
      height + 0.6;

    top.castShadow = true;

    group.add(
      top
    );

    group.position.set(
      x,
      y,
      z
    );

    kitchenGroup.add(
      group
    );
  }

  function createTable(
    x,
    y,
    z
  ) {
    const group =
      new THREE.Group();

    const tabletop =
      new THREE.Mesh(
        new THREE.BoxGeometry(
          33,
          2,
          19
        ),
        new THREE.MeshStandardMaterial({
          color: 0xb8754d,
          roughness: 0.7
        })
      );

    tabletop.position.y =
      11;

    tabletop.castShadow = true;
    tabletop.receiveShadow = true;

    group.add(
      tabletop
    );

    const plateMaterial =
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.35
      });

    for (
      let i = -1;
      i <= 1;
      i += 2
    ) {
      const plate =
        new THREE.Mesh(
          new THREE.CylinderGeometry(
            3,
            3,
            0.35,
            24
          ),
          plateMaterial
        );

      plate.position.set(
        i * 8,
        12.2,
        0
      );

      plate.castShadow = true;

      group.add(
        plate
      );
    }

    group.position.set(
      x,
      y,
      z
    );

    kitchenGroup.add(
      group
    );
  }

  function createChair(
    x,
    y,
    z,
    rotation
  ) {
    const group =
      new THREE.Group();

    const seat =
      new THREE.Mesh(
        new THREE.BoxGeometry(
          8,
          1.5,
          8
        ),
        new THREE.MeshStandardMaterial({
          color: 0x7c86d9,
          roughness: 0.75
        })
      );

    seat.position.y =
      5;

    seat.castShadow = true;

    group.add(
      seat
    );

    const back =
      new THREE.Mesh(
        new THREE.BoxGeometry(
          8,
          8,
          1.3
        ),
        new THREE.MeshStandardMaterial({
          color: 0x626bb1,
          roughness: 0.75
        })
      );

    back.position.set(
      0,
      9,
      -3.3
    );

    back.castShadow = true;

    group.add(
      back
    );

    group.position.set(
      x,
      y,
      z
    );

    group.rotation.y =
      rotation;

    kitchenGroup.add(
      group
    );
  }

  function createStove(
    x,
    y,
    z
  ) {
    const group =
      new THREE.Group();

    const body =
      new THREE.Mesh(
        new THREE.BoxGeometry(
          20,
          10,
          10
        ),
        new THREE.MeshStandardMaterial({
          color: 0x5c6575,
          metalness: 0.3,
          roughness: 0.55
        })
      );

    body.position.y =
      5;

    body.castShadow = true;

    group.add(
      body
    );

    for (
      let i = -1;
      i <= 1;
      i += 2
    ) {
      const burner =
        new THREE.Mesh(
          new THREE.CylinderGeometry(
            2.5,
            2.5,
            0.3,
            24
          ),
          new THREE.MeshStandardMaterial({
            color: 0x252936,
            metalness: 0.55
          })
        );

      burner.position.set(
        i * 5,
        10.25,
        0
      );

      group.add(
        burner
      );
    }

    group.position.set(
      x,
      y,
      z
    );

    kitchenGroup.add(
      group
    );
  }

  function createRefrigerator(
    x,
    y,
    z
  ) {
    const group =
      new THREE.Group();

    const body =
      new THREE.Mesh(
        new THREE.BoxGeometry(
          16,
          30,
          13
        ),
        new THREE.MeshStandardMaterial({
          color: 0xf4f7fb,
          metalness: 0.2,
          roughness: 0.3
        })
      );

    body.position.y =
      15;

    body.castShadow = true;
    body.receiveShadow = true;

    group.add(
      body
    );

    const line =
      new THREE.Mesh(
        new THREE.BoxGeometry(
          16.1,
          0.25,
          13.1
        ),
        new THREE.MeshStandardMaterial({
          color: 0xbac7d4,
          metalness: 0.3
        })
      );

    line.position.y =
      20;

    group.add(
      line
    );

    const handleMaterial =
      new THREE.MeshStandardMaterial({
        color: 0x6e7d8d,
        metalness: 0.8,
        roughness: 0.2
      });

    const handleA =
      new THREE.Mesh(
        new THREE.BoxGeometry(
          0.8,
          7,
          0.8
        ),
        handleMaterial
      );

    handleA.position.set(
      -5.5,
      24,
      6.8
    );

    group.add(
      handleA
    );

    const handleB =
      new THREE.Mesh(
        new THREE.BoxGeometry(
          0.8,
          6,
          0.8
        ),
        handleMaterial
      );

    handleB.position.set(
      -5.5,
      12,
      6.8
    );

    group.add(
      handleB
    );

    const label =
      createTextSprite(
        "大冰箱",
        "#355070",
        1.4
      );

    label.position.set(
      0,
      34,
      0
    );

    group.add(
      label
    );

    group.position.set(
      x,
      y,
      z
    );

    kitchenGroup.add(
      group
    );

    return group;
  }

  function createKitchenDecorations() {
    const colors = [
      0xff595e,
      0xffca3a,
      0x8ac926,
      0xff924c
    ];

    for (
      let i = 0;
      i < 12;
      i++
    ) {
      const fruit =
        new THREE.Mesh(
          new THREE.SphereGeometry(
            1.4,
            16,
            12
          ),
          new THREE.MeshStandardMaterial({
            color:
              colors[
                i %
                colors.length
              ],
            roughness: 0.65
          })
        );

      fruit.position.set(
        -34 + (
          i % 4
        ) * 6,
        11.2,
        -35 + Math.floor(i / 4) * 2.4
      );

      fruit.castShadow = true;

      kitchenGroup.add(
        fruit
      );
    }
  }

  function createPlayer() {
    const group =
      new THREE.Group();

    group.position.copy(
      PLAYER_START_POSITION
    );

    const bodyMaterial =
      new THREE.MeshStandardMaterial({
        color: 0xff91bd,
        roughness: 0.7
      });

    const body =
      new THREE.Mesh(
        new THREE.SphereGeometry(
          4,
          32,
          24
        ),
        bodyMaterial
      );

    body.position.y =
      5;

    body.castShadow = true;

    group.add(
      body
    );

    const leftHand =
      new THREE.Mesh(
        new THREE.SphereGeometry(
          1.5,
          24,
          16
        ),
        bodyMaterial
      );

    leftHand.scale.set(
      1.45,
      0.72,
      0.72
    );

    leftHand.position.set(
      -3.6,
      4.8,
      0
    );

    group.add(
      leftHand
    );

    const rightHand =
      leftHand.clone();

    rightHand.position.x =
      3.6;

    group.add(
      rightHand
    );

    const footMaterial =
      new THREE.MeshStandardMaterial({
        color: 0xd9365b,
        roughness: 0.7
      });

    const leftFoot =
      new THREE.Mesh(
        new THREE.SphereGeometry(
          1.9,
          24,
          16
        ),
        footMaterial
      );

    leftFoot.scale.set(
      1.5,
      0.7,
      1.8
    );

    leftFoot.position.set(
      -1.8,
      1.7,
      1.2
    );

    group.add(
      leftFoot
    );

    const rightFoot =
      leftFoot.clone();

    rightFoot.position.x =
      1.8;

    group.add(
      rightFoot
    );

    const eyeWhite =
      new THREE.MeshStandardMaterial({
        color: 0xffffff
      });

    const eyeDark =
      new THREE.MeshStandardMaterial({
        color: 0x152b69
      });

    const eyeBlue =
      new THREE.MeshStandardMaterial({
        color: 0x3a86ff
      });

    [-1.35, 1.35].forEach(
      function (x) {
        const white =
          new THREE.Mesh(
            new THREE.SphereGeometry(
              1.05,
              24,
              18
            ),
            eyeWhite
          );

        white.scale.set(
          0.8,
          1.35,
          0.45
        );

        white.position.set(
          x,
          6.5,
          3.55
        );

        group.add(
          white
        );

        const dark =
          new THREE.Mesh(
            new THREE.SphereGeometry(
              0.65,
              20,
              16
            ),
            eyeDark
          );

        dark.scale.set(
          0.8,
          1.3,
          0.5
        );

        dark.position.set(
          x,
          6.5,
          4.05
        );

        group.add(
          dark
        );

        const blue =
          new THREE.Mesh(
            new THREE.SphereGeometry(
              0.33,
              16,
              12
            ),
            eyeBlue
          );

        blue.position.set(
          x,
          7.15,
          4.18
        );

        group.add(
          blue
        );
      }
    );

    const blushMaterial =
      new THREE.MeshStandardMaterial({
        color: 0xff5f87
      });

    [-2.5, 2.5].forEach(
      function (x) {
        const blush =
          new THREE.Mesh(
            new THREE.SphereGeometry(
              0.65,
              16,
              12
            ),
            blushMaterial
          );

        blush.scale.set(
          1.5,
          0.55,
          0.35
        );

        blush.position.set(
          x,
          4.8,
          3.65
        );

        group.add(
          blush
        );
      }
    );

    const mouth =
      new THREE.Mesh(
        new THREE.SphereGeometry(
          0.42,
          16,
          12
        ),
        new THREE.MeshStandardMaterial({
          color: 0x7f2949
        })
      );

    mouth.scale.set(
      0.9,
      1.3,
      0.45
    );

    mouth.position.set(
      0,
      4.3,
      3.9
    );

    group.add(
      mouth
    );

    const accessory =
      createAccessory(
        window.gameData
          ? window.gameData.accessory
          : "none"
      );

    if (accessory) {
      group.add(
        accessory
      );
    }

    playerNameSprite =
      createTextSprite(
        window.gameData
          ? window.gameData.playerName
          : "玩家",
        "#ffffff",
        1.15
      );

    playerNameSprite.position.set(
      0,
      12,
      0
    );

    group.add(
      playerNameSprite
    );

    player = {
      group,
      body,
      leftHand,
      rightHand,
      leftFoot,
      rightFoot
    };

    scene.add(
      group
    );
  }

  function createAccessory(
    type
  ) {
    const group =
      new THREE.Group();

    if (
      type === "bow"
    ) {
      const material =
        new THREE.MeshStandardMaterial({
          color: 0xff477e
        });

      const left =
        new THREE.Mesh(
          new THREE.SphereGeometry(
            1.4,
            20,
            16
          ),
          material
        );

      left.scale.set(
        1.4,
        0.8,
        0.4
      );

      left.position.set(
        -1.6,
        9.1,
        1.5
      );

      const right =
        left.clone();

      right.position.x =
        1.6;

      const center =
        new THREE.Mesh(
          new THREE.SphereGeometry(
            0.75,
            20,
            16
          ),
          material
        );

      center.position.set(
        0,
        9.1,
        1.5
      );

      group.add(
        left,
        right,
        center
      );
    }

    if (
      type === "crown"
    ) {
      const crown =
        new THREE.Mesh(
          new THREE.ConeGeometry(
            2.4,
            3,
            5
          ),
          new THREE.MeshStandardMaterial({
            color: 0xffd166,
            metalness: 0.35
          })
        );

      crown.position.y =
        10.2;

      crown.rotation.y =
        Math.PI / 5;

      group.add(
        crown
      );
    }

    if (
      type === "sunglasses"
    ) {
      const material =
        new THREE.MeshStandardMaterial({
          color: 0x171a2b,
          metalness: 0.25
        });

      const left =
        new THREE.Mesh(
          new THREE.SphereGeometry(
            1.2,
            20,
            16
          ),
          material
        );

      left.scale.set(
        1.25,
        0.75,
        0.25
      );

      left.position.set(
        -1.35,
        6.5,
        4.35
      );

      const right =
        left.clone();

      right.position.x =
        1.35;

      const bridge =
        new THREE.Mesh(
          new THREE.BoxGeometry(
            1.4,
            0.25,
            0.25
          ),
          material
        );

      bridge.position.set(
        0,
        6.5,
        4.3
      );

      group.add(
        left,
        right,
        bridge
      );
    }

    return group;
  }

  function createPet() {
    const group =
      new THREE.Group();

    const body =
      new THREE.Mesh(
        new THREE.SphereGeometry(
          2.1,
          24,
          18
        ),
        new THREE.MeshStandardMaterial({
          color: 0x8ee7ff,
          emissive: 0x235d76,
          emissiveIntensity: 0.35
        })
      );

    body.position.y =
      3;

    group.add(
      body
    );

    const wingMaterial =
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.88
      });

    const leftWing =
      new THREE.Mesh(
        new THREE.SphereGeometry(
          1.5,
          20,
          14
        ),
        wingMaterial
      );

    leftWing.scale.set(
      1.7,
      0.7,
      0.35
    );

    leftWing.position.set(
      -1.9,
      3.3,
      0
    );

    const rightWing =
      leftWing.clone();

    rightWing.position.x =
      1.9;

    group.add(
      leftWing,
      rightWing
    );

    group.position.set(
      -52,
      5,
      36
    );

    pet = {
      group
    };

    group.visible =
      Boolean(
        window.gameData &&
        window.gameData.petFollow
      );

    scene.add(
      group
    );
  }

  function createTextSprite(
    text,
    color,
    scale
  ) {
    const canvas =
      document.createElement(
        "canvas"
      );

    canvas.width = 512;
    canvas.height = 128;

    const context =
      canvas.getContext(
        "2d"
      );

    context.clearRect(
      0,
      0,
      canvas.width,
      canvas.height
    );

    context.font =
      "bold 48px Arial, Microsoft JhengHei, sans-serif";

    context.textAlign =
      "center";

    context.textBaseline =
      "middle";

    context.fillStyle =
      "rgba(30, 20, 60, 0.76)";

    roundRect(
      context,
      8,
      12,
      496,
      104,
      28
    );

    context.fill();

    context.fillStyle =
      color;

    context.fillText(
      text,
      canvas.width / 2,
      canvas.height / 2
    );

    const texture =
      new THREE.CanvasTexture(
        canvas
      );

    const material =
      new THREE.SpriteMaterial({
        map: texture,
        transparent: true,
        depthTest: false
      });

    const sprite =
      new THREE.Sprite(
        material
      );

    sprite.scale.set(
      scale * 8,
      scale * 2,
      1
    );

    return sprite;
  }

  function roundRect(
    context,
    x,
    y,
    width,
    height,
    radius
  ) {
    context.beginPath();

    context.moveTo(
      x + radius,
      y
    );

    context.arcTo(
      x + width,
      y,
      x + width,
      y + height,
      radius
    );

    context.arcTo(
      x + width,
      y + height,
      x,
      y + height,
      radius
    );

    context.arcTo(
      x,
      y + height,
      x,
      y,
      radius
    );

    context.arcTo(
      x,
      y,
      x + width,
      y,
      radius
    );

    context.closePath();
  }

  function bindThreeEvents() {
    window.addEventListener(
      "keydown",
      function (event) {
        keys[event.code] = true;

        if (
          [
            "ArrowUp",
            "ArrowDown",
            "ArrowLeft",
            "ArrowRight",
            "KeyW",
            "KeyA",
            "KeyS",
            "KeyD"
          ].includes(event.code)
        ) {
          event.preventDefault();
        }
      },
      {
        passive: false
      }
    );

    window.addEventListener(
      "keyup",
      function (event) {
        keys[event.code] = false;
      }
    );

    renderer.domElement.addEventListener(
      "pointerdown",
      handlePointerDown
    );

    renderer.domElement.addEventListener(
      "pointermove",
      handlePointerMove
    );

    renderer.domElement.addEventListener(
      "pointerup",
      handlePointerUp
    );

    renderer.domElement.addEventListener(
      "pointercancel",
      handlePointerUp
    );

    renderer.domElement.addEventListener(
      "wheel",
      handleWheel,
      {
        passive: false
      }
    );

    document
      .querySelectorAll("[data-three-key]")
      .forEach(
        function (button) {
          const key =
            button.getAttribute(
              "data-three-key"
            );

          button.addEventListener(
            "pointerdown",
            function (event) {
              event.preventDefault();
              event.stopPropagation();
              touchKeys[key] = true;
            },
            {
              passive: false
            }
          );

          button.addEventListener(
            "pointerup",
            function (event) {
              event.preventDefault();
              event.stopPropagation();
              touchKeys[key] = false;
            },
            {
              passive: false
            }
          );

          button.addEventListener(
            "pointercancel",
            function () {
              touchKeys[key] = false;
            }
          );

          button.addEventListener(
            "pointerleave",
            function () {
              touchKeys[key] = false;
            }
          );
        }
      );

    const touchToggle =
      document.getElementById(
        "three-touch-toggle"
      );

    if (touchToggle) {
      touchToggle.addEventListener(
        "click",
        function (event) {
          event.preventDefault();
          event.stopPropagation();

          if (
            mobileControlsElement
          ) {
            mobileControlsElement.classList.toggle(
              "active"
            );
          }
        }
      );
    }

    /*
      修正版「尋找蛋糕」按鈕事件。

      同時綁定 pointerup 和 click，
      避免手機與桌面瀏覽器行為不同。
    */
    if (findCakeButton) {
      findCakeButton.style.pointerEvents =
        "auto";

      findCakeButton.style.zIndex =
        "1000";

      findCakeButton.addEventListener(
        "pointerdown",
        function (event) {
          event.preventDefault();
          event.stopPropagation();
        },
        {
          passive: false
        }
      );

      findCakeButton.addEventListener(
        "pointerup",
        function (event) {
          event.preventDefault();
          event.stopPropagation();

          enterP5FromButton();
        },
        {
          passive: false
        }
      );

      findCakeButton.addEventListener(
        "click",
        function (event) {
          event.preventDefault();
          event.stopPropagation();

          enterP5FromButton();
        },
        {
          passive: false
        }
      );
    }
  }

  /*
    按鈕進入 p5.js。

    這個函式不只檢查 canFindCake，
    也檢查按鈕是否正在顯示，
    避免畫面上明明有按鈕卻被狀態擋掉。
  */
  function enterP5FromButton() {
    if (
      !findCakeButton
    ) {
      return;
    }

    const buttonIsVisible =
      getComputedStyle(
        findCakeButton
      ).display !== "none";

    if (
      !canFindCake &&
      !buttonIsVisible
    ) {
      return;
    }

    if (
      window.gameState !== "kitchen"
    ) {
      return;
    }

    threeGamePaused = true;
    threeGameStarted = false;

    hideFindCakeButton();

    if (
      threeContainer
    ) {
      threeContainer.style.display =
        "none";
    }

    showThreeMessage(
      "找到冰箱了！準備進入英文冒險……",
      180
    );

    setTimeout(
      function () {
        if (
          typeof window.enterP5Stage ===
          "function"
        ) {
          window.enterP5Stage();
        } else {
          console.error(
            "找不到 window.enterP5Stage()"
          );
        }
      },
      180
    );
  }

  function hideFindCakeButton() {
    if (
      !findCakeButton
    ) {
      return;
    }

    findCakeButton.classList.remove(
      "show"
    );

    findCakeButton.style.display =
      "none";

    findCakeButton.style.pointerEvents =
      "none";
  }

  function showFindCakeButton() {
    if (
      !findCakeButton
    ) {
      return;
    }

    findCakeButton.classList.add(
      "show"
    );

    findCakeButton.style.display =
      "block";

    findCakeButton.style.pointerEvents =
      "auto";

    findCakeButton.style.zIndex =
      "1000";
  }

  function handlePointerDown(
    event
  ) {
    if (
      window.gameState !== "kitchen" ||
      !threeGameStarted
    ) {
      return;
    }

    pointerDown = true;
    pointerMoved = false;

    lastPointerX =
      event.clientX;

    lastPointerY =
      event.clientY;

    renderer.domElement.setPointerCapture(
      event.pointerId
    );
  }

  function handlePointerMove(
    event
  ) {
    if (
      window.gameState !== "kitchen" ||
      !threeGameStarted
    ) {
      return;
    }

    const deltaX =
      event.clientX -
      lastPointerX;

    const deltaY =
      event.clientY -
      lastPointerY;

    if (
      Math.abs(deltaX) > 3 ||
      Math.abs(deltaY) > 3
    ) {
      pointerMoved = true;
    }

    if (
      pointerDown
    ) {
      cameraYaw -=
        deltaX * 0.008;

      cameraPitch +=
        deltaY * 0.006;

      cameraPitch =
        THREE.MathUtils.clamp(
          cameraPitch,
          THREE.MathUtils.degToRad(20),
          THREE.MathUtils.degToRad(50)
        );
    } else {
      const normalizedY =
        event.clientY /
        Math.max(
          1,
          window.innerHeight
        );

      const desiredPitch =
        THREE.MathUtils.lerp(
          THREE.MathUtils.degToRad(20),
          THREE.MathUtils.degToRad(50),
          normalizedY
        );

      cameraPitch =
        THREE.MathUtils.lerp(
          cameraPitch,
          desiredPitch,
          0.08
        );
    }

    lastPointerX =
      event.clientX;

    lastPointerY =
      event.clientY;
  }

  function handlePointerUp(
    event
  ) {
    if (
      window.gameState !== "kitchen" ||
      !threeGameStarted
    ) {
      return;
    }

    if (
      !pointerMoved &&
      event.pointerType !== "touch"
    ) {
      setTargetFromScreen(
        event.clientX,
        event.clientY
      );
    }

    pointerDown = false;

    if (
      renderer.domElement.hasPointerCapture(
        event.pointerId
      )
    ) {
      renderer.domElement.releasePointerCapture(
        event.pointerId
      );
    }
  }

  function handleWheel(
    event
  ) {
    if (
      window.gameState !== "kitchen" ||
      !threeGameStarted
    ) {
      return;
    }

    event.preventDefault();

    cameraDistance +=
      event.deltaY * 0.04;

    cameraDistance =
      THREE.MathUtils.clamp(
        cameraDistance,
        35,
        100
      );
  }

  function setTargetFromScreen(
    screenX,
    screenY
  ) {
    if (
      !camera ||
      !floorMesh
    ) {
      return;
    }

    const rect =
      renderer.domElement.getBoundingClientRect();

    const ndc =
      new THREE.Vector2(
        (
          (
            screenX -
            rect.left
          ) /
          rect.width
        ) *
          2 -
          1,
        -(
          (
            screenY -
            rect.top
          ) /
          rect.height
        ) *
          2 +
          1
      );

    const raycaster =
      new THREE.Raycaster();

    raycaster.setFromCamera(
      ndc,
      camera
    );

    const intersections =
      raycaster.intersectObjects(
        kitchenGroup.children,
        true
      );

    for (
      let i = 0;
      i < intersections.length;
      i++
    ) {
      if (
        intersections[i].object.userData
          .isKitchenFloor
      ) {
        targetPoint =
          intersections[i].point.clone();

        targetPoint.y = 0;

        return;
      }
    }
  }

  function animate() {
    animationFrameId =
      requestAnimationFrame(
        animate
      );

    if (
      !renderer ||
      !scene ||
      !camera
    ) {
      return;
    }

    const delta =
      Math.min(
        clock.getDelta(),
        0.05
      );

    if (
      window.gameState === "kitchen" &&
      threeGameStarted &&
      !threeGamePaused
    ) {
      updateThreeGame(
        delta
      );
    }

    updateCamera();
    updateDynamicObjects(
      delta
    );

    renderer.render(
      scene,
      camera
    );
  }

  function updateThreeGame(
    delta
  ) {
    if (
      messageTimer > 0
    ) {
      messageTimer -=
        delta;

      if (
        messageTimer <= 0 &&
        threeMessageElement
      ) {
        threeMessageElement.classList.remove(
          "show"
        );
      }
    }

    if (
      invincibleTimer > 0
    ) {
      invincibleTimer -=
        delta;

      player.group.visible =
        Math.floor(
          invincibleTimer * 12
        ) %
          2 ===
        0;
    } else {
      player.group.visible =
        true;
    }

    const movement =
      getMovementVector();

    if (
      movement.lengthSq() > 0
    ) {
      targetPoint = null;

      movePlayer(
        movement,
        delta
      );
    } else if (
      targetPoint
    ) {
      const direction =
        new THREE.Vector3()
          .subVectors(
            targetPoint,
            player.group.position
          );

      direction.y = 0;

      const distance =
        direction.length();

      if (
        distance > 2.5
      ) {
        direction.normalize();

        movePlayer(
          direction,
          delta
        );
      } else {
        targetPoint = null;
      }
    } else {
      animatePlayer(
        false,
        delta
      );
    }

    updatePet(
      delta
    );

    updateForks(
      delta
    );

    spawnForks(
      delta
    );

    checkRefrigeratorDistance();

    updateHealthHUD();
  }

  function getMovementVector() {
    const horizontal =
      isPressed(
        "ArrowRight",
        "KeyD"
      )
        ? 1
        : isPressed(
            "ArrowLeft",
            "KeyA"
          )
          ? -1
          : 0;

    const vertical =
      isPressed(
        "ArrowDown",
        "KeyS"
      )
        ? 1
        : isPressed(
            "ArrowUp",
            "KeyW"
          )
          ? -1
          : 0;

    const vector =
      new THREE.Vector3(
        horizontal,
        0,
        vertical
      );

    if (
      vector.lengthSq() > 0
    ) {
      vector.normalize();
    }

    return vector;
  }

  function isPressed(
    primary,
    secondary
  ) {
    return Boolean(
      keys[primary] ||
      keys[secondary] ||
      touchKeys[primary] ||
      touchKeys[secondary]
    );
  }

  function movePlayer(
    direction,
    delta
  ) {
    const speed = 25;

    player.group.position.x +=
      direction.x *
      speed *
      delta;

    player.group.position.z +=
      direction.z *
      speed *
      delta;

    player.group.position.x =
      THREE.MathUtils.clamp(
        player.group.position.x,
        -WORLD_WIDTH / 2 + 8,
        WORLD_WIDTH / 2 - 8
      );

    player.group.position.z =
      THREE.MathUtils.clamp(
        player.group.position.z,
        -WORLD_DEPTH / 2 + 8,
        WORLD_DEPTH / 2 - 8
      );

    const targetRotation =
      Math.atan2(
        direction.x,
        direction.z
      );

    let difference =
      targetRotation -
      player.group.rotation.y;

    while (
      difference > Math.PI
    ) {
      difference -=
        Math.PI * 2;
    }

    while (
      difference < -Math.PI
    ) {
      difference +=
        Math.PI * 2;
    }

    player.group.rotation.y +=
      difference *
      Math.min(
        1,
        delta * 12
      );

    walkTime +=
      delta * 12;

    animatePlayer(
      true,
      delta
    );
  }

  function animatePlayer(
    walking,
    delta
  ) {
    if (
      !player
    ) {
      return;
    }

    if (
      walking
    ) {
      const swing =
        Math.sin(
          walkTime
        ) *
        0.45;

      player.leftFoot.rotation.x =
        swing;

      player.rightFoot.rotation.x =
        -swing;

      player.leftHand.rotation.z =
        -swing * 0.7;

      player.rightHand.rotation.z =
        swing * 0.7;

      player.body.position.y =
        5 +
        Math.abs(
          Math.sin(
            walkTime * 2
          )
        ) *
          0.35;
    } else {
      player.leftFoot.rotation.x =
        THREE.MathUtils.lerp(
          player.leftFoot.rotation.x,
          0,
          delta * 8
        );

      player.rightFoot.rotation.x =
        THREE.MathUtils.lerp(
          player.rightFoot.rotation.x,
          0,
          delta * 8
        );

      player.leftHand.rotation.z =
        THREE.MathUtils.lerp(
          player.leftHand.rotation.z,
          0,
          delta * 8
        );

      player.rightHand.rotation.z =
        THREE.MathUtils.lerp(
          player.rightHand.rotation.z,
          0,
          delta * 8
        );

      player.body.position.y =
        THREE.MathUtils.lerp(
          player.body.position.y,
          5,
          delta * 8
        );
    }
  }

  function updatePet(
    delta
  ) {
    if (
      !pet ||
      !player ||
      !window.gameData ||
      !window.gameData.petFollow
    ) {
      return;
    }

    const behind =
      new THREE.Vector3(
        0,
        4.8,
        -10
      );

    behind.applyQuaternion(
      player.group.quaternion
    );

    const target =
      player.group.position
        .clone()
        .add(
          behind
        );

    pet.group.position.lerp(
      target,
      Math.min(
        1,
        delta * 4
      )
    );

    pet.group.position.y =
      5 +
      Math.sin(
        performance.now() * 0.004
      ) *
        0.5;
  }

  function spawnForks(
    delta
  ) {
    forkSpawnTimer -=
      delta;

    if (
      forkSpawnTimer > 0
    ) {
      return;
    }

    forkSpawnTimer =
      1.4 +
      Math.random() * 1.8;

    if (
      !player ||
      Math.random() > 0.82
    ) {
      return;
    }

    const fork =
      createFork();

    fork.position.set(
      player.group.position.x +
        (
          Math.random() -
          0.5
        ) *
          28,
      48,
      player.group.position.z +
        (
          Math.random() -
          0.5
        ) *
          28
    );

    fork.userData.velocityY =
      -8;

    fork.userData.life =
      8;

    fork.userData.hitRadius =
      5;

    forkGroup.add(
      fork
    );
  }

  function createFork() {
    const group =
      new THREE.Group();

    const material =
      new THREE.MeshStandardMaterial({
        color: 0xdde6f0,
        metalness: 0.9,
        roughness: 0.18
      });

    const handle =
      new THREE.Mesh(
        new THREE.CylinderGeometry(
          0.45,
          0.6,
          8,
          12
        ),
        material
      );

    handle.position.y =
      -3;

    group.add(
      handle
    );

    const neck =
      new THREE.Mesh(
        new THREE.BoxGeometry(
          0.9,
          2.5,
          0.9
        ),
        material
      );

    neck.position.y =
      1;

    group.add(
      neck
    );

    for (
      let i = -1.5;
      i <= 1.5;
      i += 1
    ) {
      const tooth =
        new THREE.Mesh(
          new THREE.CylinderGeometry(
            0.22,
            0.32,
            4.4,
            10
          ),
          material
        );

      tooth.position.set(
        i,
        4.1,
        0
      );

      group.add(
        tooth
      );
    }

    return group;
  }

  function updateForks(
    delta
  ) {
    if (
      !player
    ) {
      return;
    }

    for (
      let i = forkGroup.children.length - 1;
      i >= 0;
      i--
    ) {
      const fork =
        forkGroup.children[i];

      fork.userData.velocityY -=
        28 * delta;

      fork.position.y +=
        fork.userData.velocityY *
        delta;

      fork.rotation.x +=
        delta * 5;

      fork.rotation.z +=
        delta * 2;

      fork.userData.life -=
        delta;

      const horizontalDistance =
        Math.hypot(
          fork.position.x -
            player.group.position.x,
          fork.position.z -
            player.group.position.z
        );

      const verticalDistance =
        Math.abs(
          fork.position.y -
            player.group.position.y
        );

      if (
        horizontalDistance <
          fork.userData.hitRadius &&
        verticalDistance < 7
      ) {
        damagePlayer(
          0.5
        );

        removeFork(
          fork
        );

        continue;
      }

      if (
        fork.position.y < 0 ||
        fork.userData.life <= 0
      ) {
        removeFork(
          fork
        );
      }
    }
  }

  function damagePlayer(
    amount
  ) {
    if (
      invincibleTimer > 0 ||
      !window.gameData
    ) {
      return;
    }

    window.gameData.health =
      Math.max(
        0,
        window.gameData.health -
          amount
      );

    invincibleTimer =
      1.25;

    showThreeMessage(
      `被叉子砸到了！生命值 -${amount}`,
      110
    );

    updateHealthHUD();

    if (
      window.gameData.health <= 0
    ) {
      threeGamePaused = true;

      setTimeout(
        function () {
          if (
            typeof window.showEnding ===
            "function"
          ) {
            window.showEnding(
              false,
              "生命值已用完。<br>請重新開始挑戰。"
            );
          }
        },
        500
      );
    }
  }

  function removeFork(
    fork
  ) {
    if (
      fork &&
      fork.parent
    ) {
      fork.parent.remove(
        fork
      );
    }
  }

  function clearForks() {
    if (
      !forkGroup
    ) {
      return;
    }

    while (
      forkGroup.children.length > 0
    ) {
      forkGroup.remove(
        forkGroup.children[
          forkGroup.children.length - 1
        ]
      );
    }
  }

  function checkRefrigeratorDistance() {
    if (
      !player ||
      !refrigerator
    ) {
      return;
    }

    const distance =
      player.group.position.distanceTo(
        refrigerator.position
      );

    if (
      distance < 22
    ) {
      canFindCake = true;

      if (
        objectiveElement
      ) {
        objectiveElement.textContent =
          "找到冰箱！按下「尋找蛋糕」";
      }

      showFindCakeButton();

      showThreeMessage(
        "你已經走到冰箱附近了！",
        100
      );
    } else {
      canFindCake = false;

      if (
        objectiveElement
      ) {
        objectiveElement.textContent =
          "前往冰箱附近";
      }

      hideFindCakeButton();
    }
  }

  function updateCamera() {
    if (
      !camera ||
      !player
    ) {
      return;
    }

    const target =
      player.group.position.clone();

    const horizontalDistance =
      Math.cos(
        cameraPitch
      ) *
      cameraDistance;

    const cameraY =
      Math.sin(
        cameraPitch
      ) *
      cameraDistance;

    const cameraX =
      target.x +
      Math.sin(
        cameraYaw
      ) *
        horizontalDistance;

    const cameraZ =
      target.z +
      Math.cos(
        cameraYaw
      ) *
        horizontalDistance;

    const desiredPosition =
      new THREE.Vector3(
        cameraX,
        cameraY,
        cameraZ
      );

    camera.position.lerp(
      desiredPosition,
      0.1
    );

    camera.lookAt(
      target.x,
      0,
      target.z
    );
  }

  function updateDynamicObjects(
    delta
  ) {
    if (
      playerNameSprite &&
      camera
    ) {
      playerNameSprite.quaternion.copy(
        camera.quaternion
      );
    }

    if (
      refrigerator
    ) {
      refrigerator.rotation.y =
        Math.sin(
          performance.now() * 0.0005
        ) *
        0.01;
    }

    if (
      pet
    ) {
      pet.group.rotation.y +=
        delta * 0.3;
    }
  }

  function updateHealthHUD() {
    if (
      !window.gameData
    ) {
      return;
    }

    const health =
      Math.max(
        0,
        Number(
          window.gameData.health
        )
      );

    const fullHearts =
      Math.floor(
        health
      );

    const halfHeart =
      health % 1 >= 0.5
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

    if (
      playerNameElement
    ) {
      playerNameElement.textContent =
        window.gameData.playerName ||
        "玩家";
    }
  }

  function showThreeMessage(
    text,
    frames
  ) {
    if (
      !threeMessageElement
    ) {
      return;
    }

    threeMessageElement.textContent =
      text;

    threeMessageElement.classList.add(
      "show"
    );

    messageTimer =
      Math.max(
        0.4,
        frames / 60
      );
  }

  function handleResize() {
    if (
      !camera ||
      !renderer
    ) {
      return;
    }

    camera.aspect =
      window.innerWidth /
      window.innerHeight;

    camera.updateProjectionMatrix();

    renderer.setSize(
      window.innerWidth,
      window.innerHeight
    );
  }

  function resetThreeWorld() {
    if (
      !player ||
      !pet
    ) {
      return;
    }

    player.group.position.copy(
      PLAYER_START_POSITION
    );

    player.group.rotation.y =
      0;

    player.group.visible =
      true;

    pet.group.position.set(
      -52,
      5,
      36
    );

    pet.group.visible =
      Boolean(
        window.gameData &&
        window.gameData.petFollow
      );

    clearForks();

    canFindCake = false;
    forkSpawnTimer = 0;
    invincibleTimer = 0;

    cameraYaw =
      Math.PI * 0.25;

    cameraPitch =
      THREE.MathUtils.degToRad(
        42
      );

    cameraDistance =
      62;

    targetPoint =
      null;

    hideFindCakeButton();

    if (
      objectiveElement
    ) {
      objectiveElement.textContent =
        "前往冰箱附近";
    }

    updatePlayerName();
  }

  function updatePlayerName() {
    if (
      !playerNameSprite ||
      !window.gameData
    ) {
      return;
    }

    const newSprite =
      createTextSprite(
        window.gameData.playerName ||
          "玩家",
        "#ffffff",
        1.15
      );

    playerNameSprite.material.map =
      newSprite.material.map;

    playerNameSprite.material.needsUpdate =
      true;
  }
})();