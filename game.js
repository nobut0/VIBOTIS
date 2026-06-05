// ============================================================
// VIBOTIS - 3인칭 판타지 게임
// ============================================================

// ==================== GAME STATE ====================
const GameState = {
    TITLE: 'title',
    PLAYING: 'playing',
    MENU: 'menu',
    SHOP: 'shop',
    DIALOGUE: 'dialogue',
    MAP: 'map',
    GAME_OVER: 'gameover',
    VICTORY: 'victory'
};

let currentState = GameState.TITLE;
let gameStarted = false;

const settings = {
    mouseSensitivity: 0.005,
    cameraDistance: 8,
    bgmVolume: 0.4,
    sfxVolume: 0.7,
    runToggle: false,
    showHints: true
};

const audioState = {
    context: null,
    master: null,
    bgmGain: null,
    sfxGain: null,
    bgmOsc: null,
    bgmLfo: null,
    initialized: false
};

let questStage = 0;
const QUESTS = [
    '평화의 숲에서 생존하고 단서를 수집하세요.',
    '설리의 산 상인과 대화해 장비를 준비하세요.',
    '피의 숲에서 고루크를 처치하고 제스를 구출하세요.',
    '설산에서 최종 장비를 준비하세요.',
    '자유의 들에서 류크를 처치해 세계를 구하세요.'
];

const storyFlags = {
    talkedSullyMerchant: false,
    talkedSnowMerchant: false,
    talkedJes: false
};

// ==================== THREE.JS SETUP ====================
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(0x1a1a2e);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1a2e);
scene.fog = new THREE.Fog(0x1a1a2e, 100, 400);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 5, 10);
camera.lookAt(0, 0, 0);

// CapsuleGeometry fallback for older Three.js versions
function makeCapsule(radius, length, capSeg, radSeg) {
    if (THREE.CapsuleGeometry) {
        return new THREE.CapsuleGeometry(radius, length, capSeg, radSeg);
    }
    // Fallback: cylinder with sphere caps
    const geo = new THREE.CylinderGeometry(radius, radius, length, radSeg);
    return geo;
}

// ==================== LIGHTING ====================
const ambientLight = new THREE.AmbientLight(0x404060, 0.5);
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
dirLight.position.set(50, 100, 50);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 2048;
dirLight.shadow.mapSize.height = 2048;
dirLight.shadow.camera.near = 0.5;
dirLight.shadow.camera.far = 300;
dirLight.shadow.camera.left = -100;
dirLight.shadow.camera.right = 100;
dirLight.shadow.camera.top = 100;
dirLight.shadow.camera.bottom = -100;
scene.add(dirLight);

// ==================== PLAYER ====================
const player = {
    mesh: null,
    position: new THREE.Vector3(0, 0, 0),
    velocity: new THREE.Vector3(0, 0, 0),
    rotation: 0,
    health: 100,
    maxHealth: 100,
    gold: 50,
    speed: 8,
    jumpForce: 12,
    isGrounded: true,
    isJumping: false,
    inventory: [null, null, null, null, null, null, null],
    specialSlot: null, // shield only
    activeSlot: 0,
    healPotions: 3,
    buffPotions: 2,
    isBuffed: false,
    buffTimer: 0,
    attackCooldown: 0,
    ultimateCooldown: 0,
    isAiming: false,
    isAttacking: false,
    holdingShield: false,
    armorDefense: 0,
    armorName: '없음',
    stamina: 100,
    maxStamina: 100,
    isRunning: false,
    runLatch: false,
    interactionHint: '',
    damage: 15,
    currentRegion: 'peace_forest',
    hasJes: false, // Jes companion
    questFlags: {
        gorukDefeated: false,
        ryukDefeated: false
    },
    animTime: 0,
    moveAmount: 0,
    isDodging: false,
    dodgeCooldown: 0
};

let playerParts = {
    leftArm: null,
    rightArm: null,
    leftLeg: null,
    rightLeg: null,
    body: null
};

// Create player mesh (로키)
function createPlayer() {
    const group = new THREE.Group();
    
    // Body
    const bodyGeo = makeCapsule(0.4, 1.0, 4, 8);
    const bodyMat = new THREE.MeshPhongMaterial({ color: 0x4a6741 });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 1.2;
    body.castShadow = true;
    group.add(body);
    
    // Head
    const headGeo = new THREE.SphereGeometry(0.3, 8, 8);
    const headMat = new THREE.MeshPhongMaterial({ color: 0xffdbac });
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.y = 2.1;
    head.castShadow = true;
    group.add(head);
    
    // Hair
    const hairGeo = new THREE.SphereGeometry(0.32, 8, 8);
    const hairMat = new THREE.MeshPhongMaterial({ color: 0x3d2b1f });
    const hair = new THREE.Mesh(hairGeo, hairMat);
    hair.position.y = 2.2;
    hair.scale.set(1, 0.8, 1);
    group.add(hair);
    
    // Arms
    const armGeo = makeCapsule(0.12, 0.6, 4, 8);
    const armMat = new THREE.MeshPhongMaterial({ color: 0x4a6741 });
    const leftArm = new THREE.Mesh(armGeo, armMat);
    leftArm.position.set(-0.55, 1.3, 0);
    leftArm.castShadow = true;
    group.add(leftArm);
    
    const rightArm = new THREE.Mesh(armGeo, armMat);
    rightArm.position.set(0.55, 1.3, 0);
    rightArm.castShadow = true;
    group.add(rightArm);
    
    // Legs
    const legGeo = makeCapsule(0.15, 0.5, 4, 8);
    const legMat = new THREE.MeshPhongMaterial({ color: 0x2d2d2d });
    const leftLeg = new THREE.Mesh(legGeo, legMat);
    leftLeg.position.set(-0.2, 0.4, 0);
    group.add(leftLeg);
    
    const rightLeg = new THREE.Mesh(legGeo, legMat);
    rightLeg.position.set(0.2, 0.4, 0);
    group.add(rightLeg);
    
    group.position.copy(player.position);
    scene.add(group);
    player.mesh = group;
    
    console.log('Player created at', player.position);
}

// ==================== CAMERA CONTROL ====================
let cameraAngleX = 0;
let cameraAngleY = 0.3;
let cameraDistance = 8;
let isDragging = false;
let lastMouseX = 0;
let lastMouseY = 0;

function updateCamera() {
    if (!player.mesh) return;
    const targetPos = player.mesh.position.clone();
    targetPos.y += 2;
    
    const offsetX = Math.sin(cameraAngleX) * Math.cos(cameraAngleY) * cameraDistance;
    const offsetY = Math.sin(cameraAngleY) * cameraDistance;
    const offsetZ = Math.cos(cameraAngleX) * Math.cos(cameraAngleY) * cameraDistance;
    
    camera.position.set(
        targetPos.x + offsetX,
        targetPos.y + offsetY,
        targetPos.z + offsetZ
    );
    camera.lookAt(targetPos);
}

// ==================== INPUT ====================
const keys = {};
let mouseButtons = { left: false, right: false };

document.addEventListener('keydown', (e) => {
    keys[e.key.toLowerCase()] = true;
    handleKeyPress(e.key.toLowerCase());
});

document.addEventListener('keyup', (e) => {
    keys[e.key.toLowerCase()] = false;
    if (e.key.toLowerCase() === ' ') keys['space'] = false;
});

document.addEventListener('keydown', (e) => {
    if (e.code === 'Space') keys['space'] = true;
});
document.addEventListener('keyup', (e) => {
    if (e.code === 'Space') keys['space'] = false;
});

canvas.addEventListener('mousedown', (e) => {
    if (currentState !== GameState.PLAYING) return;
    if (e.button === 0) { mouseButtons.left = true; isDragging = true; }
    if (e.button === 2) { mouseButtons.right = true; player.isAiming = true; }
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
});

canvas.addEventListener('mouseup', (e) => {
    if (e.button === 0) { mouseButtons.left = false; isDragging = false; }
    if (e.button === 2) { mouseButtons.right = false; player.isAiming = false; }
});

canvas.addEventListener('mousemove', (e) => {
    if (currentState !== GameState.PLAYING) return;
    if (isDragging || mouseButtons.right) {
        const dx = e.clientX - lastMouseX;
        const dy = e.clientY - lastMouseY;
        cameraAngleX -= dx * settings.mouseSensitivity;
        cameraAngleY = Math.max(-0.2, Math.min(1.2, cameraAngleY + dy * settings.mouseSensitivity));
    }
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('click', (e) => {
    if (currentState === GameState.PLAYING) {
        playerAttack();
    }
});

// ==================== KEY HANDLER ====================
function handleKeyPress(key) {
    if (currentState === GameState.TITLE) return;
    
    // Number keys for inventory
    if (key >= '1' && key <= '7' && currentState === GameState.PLAYING) {
        selectInventorySlot(parseInt(key) - 1);
        return;
    }
    
    switch (key) {
        case 'h':
            if (currentState === GameState.PLAYING) {
                currentState = GameState.MENU;
                document.getElementById('menu-screen').classList.add('visible');
            } else if (currentState === GameState.MENU) {
                resumeGame();
            }
            break;
        case 'm':
            if (currentState === GameState.PLAYING) {
                toggleMap();
            } else if (currentState === GameState.MAP) {
                toggleMap();
            }
            break;
        case 'x':
            if (currentState === GameState.PLAYING) interact();
            else if (currentState === GameState.SHOP) closeShop();
            break;
        case '=':
        case '+':
            if (currentState === GameState.PLAYING) interactMerchant();
            break;
        case 'b':
            if (currentState === GameState.PLAYING) useHealPotion();
            break;
        case 'c':
            if (currentState === GameState.PLAYING) useBuffPotion();
            break;
        case 'r':
            if (currentState === GameState.PLAYING) useUltimate();
            break;
        case 'n':
            if (currentState === GameState.PLAYING) dropWeapon();
            break;
        case 'y':
            if (currentState === GameState.PLAYING) toggleShield();
            break;
        case ' ':
            if (currentState === GameState.PLAYING) jump();
            break;
        case 'q':
            if (currentState === GameState.PLAYING) dodge();
            break;
        case 'shift':
            if (currentState === GameState.PLAYING && settings.runToggle) {
                player.runLatch = !player.runLatch;
            }
            break;
        case 'escape':
            if (currentState === GameState.PLAYING) {
                currentState = GameState.MENU;
                document.getElementById('menu-screen').classList.add('visible');
            }
            break;
        case 'k':
            toggleSettings();
            break;
    }
}

// ==================== WEAPONS ====================
const WEAPONS = {
    magic_staff: {
        name: '마법 서전과 지팡이',
        icon: '🪄',
        damage: 20,
        range: 15,
        type: 'magic',
        description: '마법을 사용할 수 있는 지팡이',
        price: 80,
        region: 'sully_mountain'
    },
    hero_sword: {
        name: '용사의 검',
        icon: '⚔️',
        damage: 35,
        range: 3,
        type: 'melee',
        description: '고루크를 처치하면 얻을 수 있는 검',
        price: 0,
        region: 'blood_forest'
    },
    shelly_gun: {
        name: '셸리의 총',
        icon: '🔫',
        damage: 25,
        range: 30,
        type: 'ranged',
        description: '무한 탄창의 총',
        price: 120,
        region: 'snow_mountain'
    },
    peace_shield: {
        name: '평화의 방패',
        icon: '🛡️',
        damage: 0,
        range: 0,
        type: 'shield',
        description: '로키의 아버지가 물려주신 방패',
        price: 0,
        defense: 50
    }
};

// ==================== ARMOR ====================
const ARMORS = {
    leather_armor: {
        name: '가죽 갑옷',
        icon: '🧥',
        defense: 15,
        type: 'armor',
        description: '가벼운 가죽 갑옷',
        price: 60
    },
    iron_armor: {
        name: '철 갑옷',
        icon: '🛡️',
        defense: 30,
        type: 'armor',
        description: '튼튼한 철 갑옷',
        price: 100
    }
};

// ==================== REGIONS ====================
// 순서: 평화의 숲 → 설리의 산 → 피의 숲 → 설산 → 자유의 들
const REGIONS = {
    peace_forest: {
        name: '평화의 숲',
        color: 0x2d5a27,
        treeColor: 0x1a4d1a,
        center: new THREE.Vector3(0, 0, 0),
        radius: 80,
        description: '로키의 고향. 류크에 의해 파괴되었다.'
    },
    sully_mountain: {
        name: '설리의 산',
        color: 0x5a5a3a,
        treeColor: 0x2d4a2d,
        center: new THREE.Vector3(250, 0, 0),
        radius: 70,
        description: '설리 마을이 있는 산'
    },
    blood_forest: {
        name: '피의 숲',
        color: 0x4a1a1a,
        treeColor: 0x3d0000,
        center: new THREE.Vector3(500, 0, 0),
        radius: 70,
        description: '고루크가 사는 어두운 숲'
    },
    snow_mountain: {
        name: '설산',
        color: 0xcccccc,
        treeColor: 0x1a3d1a,
        center: new THREE.Vector3(750, 0, 0),
        radius: 70,
        description: '눈 덮인 산. 마을과 상인이 있다.'
    },
    freedom_field: {
        name: '자유의 들',
        color: 0x1a1a3d,
        treeColor: 0x0d0d2a,
        center: new THREE.Vector3(1000, 0, 0),
        radius: 80,
        description: '류크가 사는 곳. 최종 전투의 장소.'
    }
};

// ==================== ENTITIES ====================
let enemies = [];
let npcs = [];
let projectiles = [];
let particles = [];
let droppedItems = [];
let jesNpc = null;
const colliders = [];

const REGION_ORDER = ['peace_forest', 'sully_mountain', 'blood_forest', 'snow_mountain', 'freedom_field'];
const REGION_STAGE_GATE = {
    peace_forest: 0,
    sully_mountain: 1,
    blood_forest: 2,
    snow_mountain: 3,
    freedom_field: 4
};

// ==================== WORLD GENERATION ====================
function createWorld() {
    // Sky
    scene.background = new THREE.Color(0x1a1a2e);
    
    // Create each region
    Object.entries(REGIONS).forEach(([key, region]) => {
        createRegionTerrain(key, region);
    });
    
    // Paths between regions
    createPaths();
    
    // Spawn enemies
    spawnEnemies();
    
    // Spawn NPCs
    spawnNPCs();

    // Quest interaction objects
    spawnQuestObjects();
}

function createRegionTerrain(key, region) {
    // Ground
    const groundGeo = new THREE.CircleGeometry(region.radius, 32);
    const groundMat = new THREE.MeshPhongMaterial({ color: region.color });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.copy(region.center);
    ground.receiveShadow = true;
    scene.add(ground);
    
    // Trees
    const treeCount = key === 'freedom_field' ? 5 : 15;
    for (let i = 0; i < treeCount; i++) {
        const angle = Math.random() * Math.PI * 2;
        const dist = Math.random() * (region.radius - 10) + 5;
        const x = region.center.x + Math.cos(angle) * dist;
        const z = region.center.z + Math.sin(angle) * dist;
        createTree(x, z, region.treeColor, key);
    }
    
    // Region-specific features
    if (key === 'peace_forest') {
        createRuins(region.center);
    } else if (key === 'blood_forest') {
        createGorukLair(region.center);
    } else if (key === 'sully_mountain') {
        createVillage(region.center, 'sully');
    } else if (key === 'snow_mountain') {
        createVillage(region.center, 'snow');
        // Snow particles effect
        addSnowEffect(region.center);
    } else if (key === 'freedom_field') {
        createDarkThrone(region.center);
    }
}

function createTree(x, z, color, regionKey) {
    const group = new THREE.Group();
    
    // Trunk
    const trunkGeo = new THREE.CylinderGeometry(0.2, 0.3, 3, 6);
    const trunkMat = new THREE.MeshPhongMaterial({ color: 0x4a3520 });
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 1.5;
    trunk.castShadow = true;
    group.add(trunk);
    
    // Foliage
    const foliageGeo = new THREE.SphereGeometry(1.5, 6, 6);
    const foliageMat = new THREE.MeshPhongMaterial({ color: color });
    const foliage = new THREE.Mesh(foliageGeo, foliageMat);
    foliage.position.y = 3.5;
    foliage.castShadow = true;
    group.add(foliage);
    
    group.position.set(x, 0, z);
    group.userData = { type: 'tree', region: regionKey };
    scene.add(group);
    colliders.push({ type: 'circle', x, z, radius: 1.8 });
}

function createRuins(center) {
    // Destroyed village remains
    for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2;
        const x = center.x + Math.cos(angle) * 12;
        const z = center.z + Math.sin(angle) * 12;
        
        const ruinGeo = new THREE.BoxGeometry(
            2 + Math.random() * 2,
            1 + Math.random() * 2,
            2 + Math.random() * 2
        );
        const ruinMat = new THREE.MeshPhongMaterial({ color: 0x555544 });
        const ruin = new THREE.Mesh(ruinGeo, ruinMat);
        ruin.position.set(x, (1 + Math.random()) / 2, z);
        ruin.rotation.y = Math.random() * Math.PI;
        ruin.castShadow = true;
        scene.add(ruin);
        colliders.push({
            type: 'box',
            x,
            z,
            halfW: ruin.geometry.parameters.width * 0.6,
            halfD: ruin.geometry.parameters.depth * 0.6
        });
    }
    
    // Memorial stone
    const stoneGeo = new THREE.BoxGeometry(1, 2, 0.3);
    const stoneMat = new THREE.MeshPhongMaterial({ color: 0x888888 });
    const stone = new THREE.Mesh(stoneGeo, stoneMat);
    stone.position.set(center.x, 1, center.z);
    stone.castShadow = true;
    stone.userData = { type: 'interactable', interaction: 'memorial' };
    scene.add(stone);
    npcs.push({ mesh: stone, type: 'memorial', position: stone.position.clone() });
    colliders.push({ type: 'box', x: center.x, z: center.z, halfW: 1.2, halfD: 0.8 });
}

function createGorukLair(center) {
    // Dark hut
    const hutGroup = new THREE.Group();
    
    const wallGeo = new THREE.CylinderGeometry(4, 4, 5, 8);
    const wallMat = new THREE.MeshPhongMaterial({ color: 0x2d1f1f });
    const wall = new THREE.Mesh(wallGeo, wallMat);
    wall.position.y = 2.5;
    hutGroup.add(wall);
    
    const roofGeo = new THREE.ConeGeometry(5, 3, 8);
    const roofMat = new THREE.MeshPhongMaterial({ color: 0x1a0d0d });
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = 6.5;
    hutGroup.add(roof);
    
    hutGroup.position.set(center.x + 10, 0, center.z);
    hutGroup.castShadow = true;
    scene.add(hutGroup);
    colliders.push({ type: 'circle', x: center.x + 10, z: center.z, radius: 5.5 });
    
    // Cage for Jes
    const cageGroup = new THREE.Group();
    const barGeo = new THREE.CylinderGeometry(0.05, 0.05, 3, 4);
    const barMat = new THREE.MeshPhongMaterial({ color: 0x555555 });
    for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        const bar = new THREE.Mesh(barGeo, barMat);
        bar.position.set(Math.cos(angle) * 1, 1.5, Math.sin(angle) * 1);
        cageGroup.add(bar);
    }
    cageGroup.position.set(center.x + 15, 0, center.z + 5);
    scene.add(cageGroup);
    colliders.push({ type: 'circle', x: center.x + 15, z: center.z + 5, radius: 1.4 });
}

function createVillage(center, type) {
    const houseCount = 5;
    for (let i = 0; i < houseCount; i++) {
        const angle = (i / houseCount) * Math.PI * 2;
        const dist = 15;
        const x = center.x + Math.cos(angle) * dist;
        const z = center.z + Math.sin(angle) * dist;
        
        const houseGroup = new THREE.Group();
        
        const color = type === 'snow' ? 0xaaaacc : 0x8b7355;
        const wallGeo = new THREE.BoxGeometry(3, 3, 3);
        const wallMat = new THREE.MeshPhongMaterial({ color: color });
        const wall = new THREE.Mesh(wallGeo, wallMat);
        wall.position.y = 1.5;
        wall.castShadow = true;
        houseGroup.add(wall);
        
        const roofGeo = new THREE.ConeGeometry(2.5, 2, 4);
        const roofMat = new THREE.MeshPhongMaterial({ color: type === 'snow' ? 0xffffff : 0x8b4513 });
        const roof = new THREE.Mesh(roofGeo, roofMat);
        roof.position.y = 4;
        roof.rotation.y = Math.PI / 4;
        roof.castShadow = true;
        houseGroup.add(roof);
        
        houseGroup.position.set(x, 0, z);
        scene.add(houseGroup);
        colliders.push({ type: 'box', x, z, halfW: 2.2, halfD: 2.2 });
    }
}

function createDarkThrone(center) {
    // Dark platform
    const platformGeo = new THREE.CylinderGeometry(8, 10, 2, 8);
    const platformMat = new THREE.MeshPhongMaterial({ color: 0x1a0a2e });
    const platform = new THREE.Mesh(platformGeo, platformMat);
    platform.position.set(center.x, 1, center.z);
    platform.receiveShadow = true;
    scene.add(platform);
    colliders.push({ type: 'circle', x: center.x, z: center.z, radius: 9.5 });
    
    // Dark pillars
    for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2;
        const pillarGeo = new THREE.CylinderGeometry(0.5, 0.5, 8, 6);
        const pillarMat = new THREE.MeshPhongMaterial({ color: 0x2d0a4e });
        const pillar = new THREE.Mesh(pillarGeo, pillarMat);
        pillar.position.set(
            center.x + Math.cos(angle) * 9,
            4,
            center.z + Math.sin(angle) * 9
        );
        pillar.castShadow = true;
        scene.add(pillar);
        colliders.push({
            type: 'circle',
            x: center.x + Math.cos(angle) * 9,
            z: center.z + Math.sin(angle) * 9,
            radius: 1.2
        });
    }
    
    // Dark energy sphere
    const sphereGeo = new THREE.SphereGeometry(2, 16, 16);
    const sphereMat = new THREE.MeshPhongMaterial({ 
        color: 0x6600cc, 
        emissive: 0x330066,
        transparent: true,
        opacity: 0.7
    });
    const sphere = new THREE.Mesh(sphereGeo, sphereMat);
    sphere.position.set(center.x, 6, center.z);
    scene.add(sphere);
}

function addSnowEffect(center) {
    const snowGeo = new THREE.BufferGeometry();
    const snowCount = 500;
    const positions = new Float32Array(snowCount * 3);
    
    for (let i = 0; i < snowCount; i++) {
        positions[i * 3] = center.x + (Math.random() - 0.5) * 100;
        positions[i * 3 + 1] = Math.random() * 30;
        positions[i * 3 + 2] = center.z + (Math.random() - 0.5) * 100;
    }
    
    snowGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const snowMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.3 });
    const snow = new THREE.Points(snowGeo, snowMat);
    snow.userData = { type: 'snow', center: center };
    scene.add(snow);
}

function createPaths() {
    // Create paths between regions (순서: 평화의 숲 → 설리의 산 → 피의 숲 → 설산 → 자유의 들)
    const pathPairs = [
        ['peace_forest', 'sully_mountain'],
        ['sully_mountain', 'blood_forest'],
        ['blood_forest', 'snow_mountain'],
        ['snow_mountain', 'freedom_field']
    ];
    
    pathPairs.forEach(([from, to]) => {
        const start = REGIONS[from].center;
        const end = REGIONS[to].center;
        
        const pathGeo = new THREE.PlaneGeometry(4, start.distanceTo(end));
        const pathMat = new THREE.MeshPhongMaterial({ color: 0x5a4a3a });
        const path = new THREE.Mesh(pathGeo, pathMat);
        
        const midPoint = new THREE.Vector3().lerpVectors(start, end, 0.5);
        path.position.set(midPoint.x, 0.01, midPoint.z);
        path.rotation.x = -Math.PI / 2;
        
        const angle = Math.atan2(end.x - start.x, end.z - start.z);
        path.rotation.z = -angle;
        
        path.receiveShadow = true;
        scene.add(path);
    });
}

// ==================== ENEMIES ====================
function spawnEnemies() {
    // Goblins in peace forest
    for (let i = 0; i < 5; i++) {
        spawnGoblin(REGIONS.peace_forest.center, 'peace_forest');
    }
    
    // Goblins in blood forest
    for (let i = 0; i < 8; i++) {
        spawnGoblin(REGIONS.blood_forest.center, 'blood_forest');
    }
    
    // Goblins in paths
    for (let i = 0; i < 3; i++) {
        const pos = findSafeSpawn(REGIONS.sully_mountain.center, 26, 45);
        spawnGoblinAt(pos, 'sully_mountain');
    }
    
    // Goruk (mid-boss)
    if (!player.questFlags.gorukDefeated) {
        spawnGoruk();
    }
    
    // Ryuk (final boss)
    spawnRyuk();
}

function spawnGoblin(center, region) {
    const pos = findSafeSpawn(center, 12, 34);
    spawnGoblinAt(pos, region);
}

function spawnGoblinAt(pos, region) {
    const group = new THREE.Group();
    
    // Body
    const bodyGeo = makeCapsule(0.3, 0.5, 4, 8);
    const bodyMat = new THREE.MeshPhongMaterial({ color: 0x4a7a2a });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 0.8;
    body.castShadow = true;
    group.add(body);
    
    // Head
    const headGeo = new THREE.SphereGeometry(0.25, 8, 8);
    const headMat = new THREE.MeshPhongMaterial({ color: 0x5a8a3a });
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.y = 1.4;
    group.add(head);
    
    // Eyes (red)
    const eyeGeo = new THREE.SphereGeometry(0.05, 4, 4);
    const eyeMat = new THREE.MeshPhongMaterial({ color: 0xff0000, emissive: 0xff0000 });
    const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
    leftEye.position.set(-0.1, 1.45, 0.2);
    group.add(leftEye);
    const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
    rightEye.position.set(0.1, 1.45, 0.2);
    group.add(rightEye);
    
    const safe = resolvePosition(pos.x, pos.z, 1.2);
    group.position.set(safe.x, 0, safe.z);
    scene.add(group);
    
    enemies.push({
        mesh: group,
        type: 'goblin',
        name: '고블린',
        health: 40,
        maxHealth: 40,
        damage: 8,
        speed: 3,
        range: 2,
        aggroRange: 15,
        position: new THREE.Vector3(safe.x, 0, safe.z),
        velocity: new THREE.Vector3(),
        attackCooldown: 0,
        windupTimer: 0,
        attacking: false,
        region: region,
        animTime: Math.random() * Math.PI,
        isDead: false
    });
}

function spawnGoruk() {
    const center = REGIONS.blood_forest.center;
    const group = new THREE.Group();
    
    // Large body
    const bodyGeo = makeCapsule(0.8, 1.5, 4, 8);
    const bodyMat = new THREE.MeshPhongMaterial({ color: 0x4a2a2a });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 1.8;
    body.castShadow = true;
    group.add(body);
    
    // Old man head
    const headGeo = new THREE.SphereGeometry(0.5, 8, 8);
    const headMat = new THREE.MeshPhongMaterial({ color: 0xffdbac });
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.y = 3.2;
    group.add(head);
    
    // White hair/beard
    const beardGeo = new THREE.ConeGeometry(0.3, 0.6, 6);
    const beardMat = new THREE.MeshPhongMaterial({ color: 0xcccccc });
    const beard = new THREE.Mesh(beardGeo, beardMat);
    beard.position.set(0, 2.8, 0.3);
    beard.rotation.x = 0.3;
    group.add(beard);
    
    // Dark aura
    const auraGeo = new THREE.SphereGeometry(1.5, 8, 8);
    const auraMat = new THREE.MeshPhongMaterial({ 
        color: 0x660000, 
        transparent: true, 
        opacity: 0.3,
        emissive: 0x330000
    });
    const aura = new THREE.Mesh(auraGeo, auraMat);
    aura.position.y = 2;
    group.add(aura);
    
    const safe = resolvePosition(center.x + 10, center.z, 1.6);
    group.position.set(safe.x, 0, safe.z);
    scene.add(group);
    
    enemies.push({
        mesh: group,
        type: 'goruk',
        name: '고루크',
        health: 300,
        maxHealth: 300,
        damage: 25,
        speed: 4,
        range: 3,
        aggroRange: 20,
        position: group.position.clone(),
        velocity: new THREE.Vector3(),
        attackCooldown: 0,
        windupTimer: 0,
        attacking: false,
        animTime: 0,
        isBoss: true,
        isDead: false
    });
}

function spawnRyuk() {
    const center = REGIONS.freedom_field.center;
    const group = new THREE.Group();
    
    // Dark armored body
    const bodyGeo = makeCapsule(0.7, 2, 4, 8);
    const bodyMat = new THREE.MeshPhongMaterial({ color: 0x1a0033, emissive: 0x0a0011 });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 2;
    body.castShadow = true;
    group.add(body);
    
    // Dark helmet/head
    const headGeo = new THREE.SphereGeometry(0.45, 8, 8);
    const headMat = new THREE.MeshPhongMaterial({ color: 0x220044, emissive: 0x110022 });
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.y = 3.5;
    group.add(head);
    
    // Glowing eyes
    const eyeGeo = new THREE.SphereGeometry(0.08, 4, 4);
    const eyeMat = new THREE.MeshPhongMaterial({ color: 0xff00ff, emissive: 0xff00ff });
    const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
    leftEye.position.set(-0.15, 3.55, 0.35);
    group.add(leftEye);
    const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
    rightEye.position.set(0.15, 3.55, 0.35);
    group.add(rightEye);
    
    // Dark wings
    const wingGeo = new THREE.PlaneGeometry(3, 4);
    const wingMat = new THREE.MeshPhongMaterial({ 
        color: 0x220033, 
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.7
    });
    const leftWing = new THREE.Mesh(wingGeo, wingMat);
    leftWing.position.set(-2, 3, -0.5);
    leftWing.rotation.y = 0.3;
    group.add(leftWing);
    const rightWing = new THREE.Mesh(wingGeo, wingMat);
    rightWing.position.set(2, 3, -0.5);
    rightWing.rotation.y = -0.3;
    group.add(rightWing);
    
    // Dark energy sphere
    const sphereGeo = new THREE.SphereGeometry(1, 16, 16);
    const sphereMat = new THREE.MeshPhongMaterial({ 
        color: 0x6600cc,
        emissive: 0x330066,
        transparent: true,
        opacity: 0.5
    });
    const sphere = new THREE.Mesh(sphereGeo, sphereMat);
    sphere.position.y = 2;
    group.add(sphere);
    
    const safe = resolvePosition(center.x, center.z, 1.8);
    group.position.set(safe.x, 0, safe.z);
    scene.add(group);
    
    enemies.push({
        mesh: group,
        type: 'ryuk',
        name: '류크',
        health: 600,
        maxHealth: 600,
        damage: 40,
        speed: 5,
        range: 4,
        aggroRange: 30,
        position: group.position.clone(),
        velocity: new THREE.Vector3(),
        attackCooldown: 0,
        windupTimer: 0,
        attacking: false,
        animTime: 0,
        isBoss: true,
        isDead: false,
        phase: 1
    });
}

// ==================== NPCs ====================
function spawnNPCs() {
    // Merchant in Sully Mountain - 물약, 가죽 갑옷, 마법 서전과 지팡이
    spawnMerchant(
        new THREE.Vector3(REGIONS.sully_mountain.center.x + 5, 0, REGIONS.sully_mountain.center.z + 15),
        'sully',
        [
            { weapon: 'magic_staff', price: 80 },
            { armor: 'leather_armor', price: 60 },
            { item: 'heal_potion', price: 20, name: '치유 물약', icon: '🧪' },
            { item: 'buff_potion', price: 30, name: '강화 물약', icon: '⚗️' }
        ]
    );
    
    // Merchant in Snow Mountain - 셸리의 총, 물약, 철 갑옷
    spawnMerchant(
        new THREE.Vector3(REGIONS.snow_mountain.center.x + 5, 0, REGIONS.snow_mountain.center.z + 15),
        'snow',
        [
            { weapon: 'shelly_gun', price: 120 },
            { armor: 'iron_armor', price: 100 },
            { item: 'heal_potion', price: 20, name: '치유 물약', icon: '🧪' },
            { item: 'buff_potion', price: 30, name: '강화 물약', icon: '⚗️' }
        ]
    );
    
    // Villagers in Sully Mountain
    for (let i = 0; i < 4; i++) {
        const angle = (i / 4) * Math.PI * 2 + 0.5;
        const dist = 20;
        const pos = new THREE.Vector3(
            REGIONS.sully_mountain.center.x + Math.cos(angle) * dist,
            0,
            REGIONS.sully_mountain.center.z + Math.sin(angle) * dist
        );
        spawnVillager(pos, 'sully');
    }
    
    // Villagers in Snow Mountain
    for (let i = 0; i < 4; i++) {
        const angle = (i / 4) * Math.PI * 2 + 0.3;
        const dist = 20;
        const pos = new THREE.Vector3(
            REGIONS.snow_mountain.center.x + Math.cos(angle) * dist,
            0,
            REGIONS.snow_mountain.center.z + Math.sin(angle) * dist
        );
        spawnVillager(pos, 'snow');
    }

    spawnMerchant(
        new THREE.Vector3(REGIONS.sully_mountain.center.x - 18, 0, REGIONS.sully_mountain.center.z - 8),
        'sully',
        [
            { weapon: 'magic_staff', price: 80 },
            { item: 'heal_potion', price: 20, name: '치유 물약', icon: '🧪' },
            { armor: 'leather_armor', price: 60 }
        ]
    );

    spawnMerchant(
        new THREE.Vector3(REGIONS.snow_mountain.center.x - 15, 0, REGIONS.snow_mountain.center.z - 8),
        'snow',
        [
            { weapon: 'shelly_gun', price: 120 },
            { item: 'buff_potion', price: 30, name: '강화 물약', icon: '⚗️' },
            { armor: 'iron_armor', price: 100 }
        ]
    );
}

function spawnMerchant(pos, village, shopItems) {
    const group = new THREE.Group();
    
    // Body (robed)
    const bodyGeo = makeCapsule(0.4, 1.2, 4, 8);
    const bodyMat = new THREE.MeshPhongMaterial({ color: 0x8b6914 });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 1.3;
    body.castShadow = true;
    group.add(body);
    
    // Head
    const headGeo = new THREE.SphereGeometry(0.3, 8, 8);
    const headMat = new THREE.MeshPhongMaterial({ color: 0xffdbac });
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.y = 2.2;
    group.add(head);
    
    // Hat
    const hatGeo = new THREE.ConeGeometry(0.35, 0.5, 6);
    const hatMat = new THREE.MeshPhongMaterial({ color: 0x8b4513 });
    const hat = new THREE.Mesh(hatGeo, hatMat);
    hat.position.y = 2.6;
    group.add(hat);
    
    // Interaction indicator
    const indicatorGeo = new THREE.SphereGeometry(0.15, 8, 8);
    const indicatorMat = new THREE.MeshPhongMaterial({ color: 0xffff00, emissive: 0xffff00 });
    const indicator = new THREE.Mesh(indicatorGeo, indicatorMat);
    indicator.position.y = 3;
    group.add(indicator);
    
    const safe = resolvePosition(pos.x, pos.z, 1.2);
    group.position.set(safe.x, 0, safe.z);
    scene.add(group);
    
    npcs.push({
        mesh: group,
        type: 'merchant',
        name: village === 'sully' ? '엘런 상인' : '브란 상인',
        position: new THREE.Vector3(safe.x, 0, safe.z),
        village: village,
        shopItems: shopItems,
        dialogueIndex: 0,
        dialogues: village === 'sully'
            ? [
                '어서 오세요. 이곳은 설리의 산입니다.',
                '고루크를 상대하려면 장비를 갖추셔야 합니다.',
                '마법 서전과 지팡이는 먼 거리에서 유리합니다.'
            ]
            : [
                '설산에 오신 걸 환영합니다.',
                '철 갑옷은 생존에 큰 도움이 됩니다.',
                '류크를 만나기 전 마지막 준비를 하세요.'
            ],
        interactionRange: 4
    });
    colliders.push({ type: 'circle', x: safe.x, z: safe.z, radius: 1.2 });
}

function spawnVillager(pos, village) {
    const group = new THREE.Group();
    
    // Body
    const colors = [0x6b4c3b, 0x4a6741, 0x5c4a7a, 0x7a5c4a];
    const bodyColor = colors[Math.floor(Math.random() * colors.length)];
    const bodyGeo = makeCapsule(0.35, 0.9, 4, 8);
    const bodyMat = new THREE.MeshPhongMaterial({ color: bodyColor });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 1.1;
    body.castShadow = true;
    group.add(body);
    
    // Head
    const headGeo = new THREE.SphereGeometry(0.25, 8, 8);
    const headMat = new THREE.MeshPhongMaterial({ color: 0xffdbac });
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.y = 1.9;
    group.add(head);
    
    // Hair
    const hairColors = [0x3d2b1f, 0x1a1a1a, 0x8b4513, 0x666666];
    const hairGeo = new THREE.SphereGeometry(0.27, 6, 6);
    const hairMat = new THREE.MeshPhongMaterial({ color: hairColors[Math.floor(Math.random() * hairColors.length)] });
    const hair = new THREE.Mesh(hairGeo, hairMat);
    hair.position.y = 2.0;
    hair.scale.set(1, 0.7, 1);
    group.add(hair);
    
    const safe = resolvePosition(pos.x, pos.z, 0.8);
    group.position.set(safe.x, 0, safe.z);
    scene.add(group);
    
    const dialogues = [
        '안녕하세요, 여행자시군요!',
        '이 마을은 평화롭답니다.',
        '상인에게 가면 좋은 물건을 살 수 있어요.',
        '조심하세요, 밖에는 고블린이 많아요.',
        '류크라는 존재가 세상을 위협하고 있대요...'
    ];
    
    npcs.push({
        mesh: group,
        type: 'villager',
        position: new THREE.Vector3(safe.x, 0, safe.z),
        village: village,
        dialogue: dialogues[Math.floor(Math.random() * dialogues.length)],
        interactionRange: 3
    });
    colliders.push({ type: 'circle', x: safe.x, z: safe.z, radius: 0.9 });
}

// ==================== PLAYER ACTIONS ====================
function selectInventorySlot(slot) {
    player.activeSlot = slot;
    document.querySelectorAll('.inv-slot').forEach((el, i) => {
        el.classList.toggle('active', i === slot);
    });
    updateInventoryUI();
}

function playerAttack() {
    if (player.attackCooldown > 0) return;
    if (currentState !== GameState.PLAYING) return;
    
    const weapon = player.inventory[player.activeSlot];
    player.isAttacking = true;
    player.attackCooldown = 0.5;
    playSfx('attack');
    
    let damage = player.damage;
    let range = 3;
    
    if (weapon) {
        damage = weapon.damage;
        range = weapon.range;
    }
    
    if (player.isBuffed) damage *= 2;
    
    // Find enemies in range
    const playerPos = player.mesh.position.clone();
    const forward = new THREE.Vector3(
        -Math.sin(cameraAngleX),
        0,
        -Math.cos(cameraAngleX)
    );
    
    if (weapon && weapon.type === 'ranged') {
        // Shoot projectile
        shootProjectile(playerPos.clone().add(new THREE.Vector3(0, 1.5, 0)), forward, damage);
    } else if (weapon && weapon.type === 'magic') {
        // Magic attack
        shootMagic(playerPos.clone().add(new THREE.Vector3(0, 1.5, 0)), forward, damage);
    } else {
        // Melee attack
        enemies.forEach(enemy => {
            if (enemy.isDead) return;
            const dist = playerPos.distanceTo(enemy.mesh.position);
            if (dist < range) {
                const toEnemy = enemy.mesh.position.clone().sub(playerPos).normalize();
                const dot = forward.dot(toEnemy);
                if (dot > 0.3) {
                    dealDamageToEnemy(enemy, damage);
                }
            }
        });
    }
    
    // Attack animation (simple scale pulse)
    if (player.mesh) {
        player.mesh.scale.set(1.1, 0.95, 1.1);
        setTimeout(() => {
            if (player.mesh) player.mesh.scale.set(1, 1, 1);
        }, 150);
    }
}

function shootProjectile(start, direction, damage) {
    const geo = new THREE.SphereGeometry(0.15, 8, 8);
    const mat = new THREE.MeshPhongMaterial({ color: 0xffaa00, emissive: 0xff8800 });
    const bullet = new THREE.Mesh(geo, mat);
    bullet.position.copy(start);
    scene.add(bullet);
    
    projectiles.push({
        mesh: bullet,
        direction: direction.clone(),
        speed: 40,
        damage: damage,
        lifetime: 2,
        type: 'bullet'
    });
}

function shootMagic(start, direction, damage) {
    const geo = new THREE.SphereGeometry(0.3, 8, 8);
    const mat = new THREE.MeshPhongMaterial({ 
        color: 0x4488ff, 
        emissive: 0x2244aa,
        transparent: true,
        opacity: 0.8
    });
    const magic = new THREE.Mesh(geo, mat);
    magic.position.copy(start);
    scene.add(magic);
    
    projectiles.push({
        mesh: magic,
        direction: direction.clone(),
        speed: 25,
        damage: damage,
        lifetime: 3,
        type: 'magic'
    });
}

function dealDamageToEnemy(enemy, damage) {
    enemy.health -= damage;
    
    // Show damage number
    showDamageNumber(enemy.mesh.position, damage);
    
    // Flash red
    enemy.mesh.children.forEach(child => {
        if (child.material) {
            const origColor = child.material.color.getHex();
            child.material.emissive = new THREE.Color(0xff0000);
            setTimeout(() => {
                child.material.emissive = new THREE.Color(0x000000);
            }, 100);
        }
    });
    
    if (enemy.health <= 0) {
        killEnemy(enemy);
    }
    
    // Update boss health bar
    if (enemy.isBoss) {
        updateBossHealthBar(enemy);
    }
}

function killEnemy(enemy) {
    enemy.isDead = true;
    scene.remove(enemy.mesh);
    
    // Drop gold
    player.gold += enemy.type === 'goblin' ? 10 : 50;
    updateGoldUI();
    
    // Special drops
    if (enemy.type === 'goruk') {
        player.questFlags.gorukDefeated = true;
        // Give hero sword
        addToInventory(WEAPONS.hero_sword);
        showDialogue('시스템', '용사의 검을 획득했습니다! 제스가 자유로워졌습니다.');
        player.hasJes = true;
        hideBossHealth();
        spawnJesNearPlayer();
        advanceQuest(3);
    } else if (enemy.type === 'ryuk') {
        player.questFlags.ryukDefeated = true;
        hideBossHealth();
        gameVictory();
    }
}

function showDamageNumber(position, damage) {
    const div = document.createElement('div');
    div.className = 'damage-number';
    div.textContent = `-${damage}`;
    
    // Project 3D to 2D
    const projected = position.clone();
    projected.y += 2;
    projected.project(camera);
    
    div.style.left = ((projected.x + 1) / 2 * window.innerWidth) + 'px';
    div.style.top = ((-projected.y + 1) / 2 * window.innerHeight) + 'px';
    
    document.getElementById('ui-overlay').appendChild(div);
    setTimeout(() => div.remove(), 1000);
}

function useHealPotion() {
    if (player.healPotions <= 0) return;
    player.healPotions--;
    player.health = Math.min(player.maxHealth, player.health + 40);
    updateHealthUI();
    document.getElementById('heal-count').textContent = player.healPotions;
    
    // Heal effect
    createParticleEffect(player.mesh.position, 0x00ff00, 10);
    playSfx('heal');
}

function useBuffPotion() {
    if (player.buffPotions <= 0) return;
    player.buffPotions--;
    player.isBuffed = true;
    player.buffTimer = 50;
    document.getElementById('buff-count').textContent = player.buffPotions;
    document.getElementById('buff-indicator').classList.add('visible');
    
    // Buff effect
    createParticleEffect(player.mesh.position, 0xff8800, 15);
    playSfx('buff');
}

function useUltimate() {
    if (player.ultimateCooldown > 0) return;
    const weapon = player.inventory[player.activeSlot];
    if (!weapon) return;
    
    player.ultimateCooldown = 15; // 15 second cooldown
    
    const playerPos = player.mesh.position.clone();
    const damage = weapon.damage * 3;
    
    // AoE damage
    enemies.forEach(enemy => {
        if (enemy.isDead) return;
        const dist = playerPos.distanceTo(enemy.mesh.position);
        if (dist < 10) {
            dealDamageToEnemy(enemy, damage);
        }
    });
    
    // Big effect
    createParticleEffect(playerPos, 0xff4400, 30);
    playSfx('ultimate');
}

function dropWeapon() {
    const weapon = player.inventory[player.activeSlot];
    if (!weapon) return;
    
    player.inventory[player.activeSlot] = null;
    updateInventoryUI();
    
    // Drop item in world
    const dropPos = player.mesh.position.clone();
    dropPos.x += Math.random() * 2 - 1;
    dropPos.z += Math.random() * 2 - 1;
    
    const geo = new THREE.BoxGeometry(0.5, 0.5, 0.5);
    const mat = new THREE.MeshPhongMaterial({ color: 0xffaa00, emissive: 0x554400 });
    const item = new THREE.Mesh(geo, mat);
    item.position.copy(dropPos);
    item.position.y = 0.5;
    scene.add(item);
    
    droppedItems.push({
        mesh: item,
        weapon: weapon,
        position: dropPos
    });
}

function toggleShield() {
    if (player.specialSlot) {
        player.holdingShield = !player.holdingShield;
        document.getElementById('special-slot').classList.toggle('active', player.holdingShield);
    }
}

function jump() {
    if (!player.isGrounded) return;
    player.velocity.y = player.jumpForce;
    player.isGrounded = false;
    player.isJumping = true;
    playSfx('jump');
}

function dodge() {
    if (player.dodgeCooldown > 0 || player.stamina < 20) return;
    player.dodgeCooldown = 1.2;
    player.stamina = Math.max(0, player.stamina - 20);
    player.isDodging = true;
    const dashDir = new THREE.Vector3();
    camera.getWorldDirection(dashDir);
    dashDir.y = 0;
    dashDir.normalize();
    player.mesh.position.add(dashDir.multiplyScalar(4));
    setTimeout(() => player.isDodging = false, 140);
    playSfx('dodge');
}

// ==================== INTERACTION ====================
function interact() {
    if (currentState !== GameState.PLAYING) return;
    
    const playerPos = player.mesh.position;
    
    // Check NPCs
    for (const npc of npcs) {
        const dist = playerPos.distanceTo(npc.position || npc.mesh.position);
        if (dist < (npc.interactionRange || 4)) {
            if (npc.type === 'merchant') {
                const line = npc.dialogues[npc.dialogueIndex % npc.dialogues.length];
                npc.dialogueIndex += 1;
                showDialogue(npc.name || '상인', line);
                if (npc.village === 'sully') {
                    storyFlags.talkedSullyMerchant = true;
                    advanceQuest(1);
                }
                if (npc.village === 'snow') {
                    storyFlags.talkedSnowMerchant = true;
                    advanceQuest(3);
                }
                setTimeout(() => openShop(npc), 500);
                return;
            } else if (npc.type === 'memorial') {
                showDialogue('기념비', '이곳은 한때 평화의 마을이었다... 류크의 공격으로 모든 것이 파괴되었다.');
                advanceQuest(0);
                return;
            } else if (npc.type === 'villager') {
                showDialogue('주민', npc.dialogue);
                return;
            } else if (npc.type === 'jes') {
                showDialogue('제스', '로키, 이제 내가 함께 싸울게. 류크를 끝내자!');
                storyFlags.talkedJes = true;
                advanceQuest(4);
                return;
            } else if (npc.type === 'quest_object' && !npc.completed) {
                npc.completed = true;
                npc.mesh.material.color.setHex(0x888888);
                showDialogue('오브젝트', `${npc.label} 완료`);
                if (npc.questKey === 'peace_relic') advanceQuest(1);
                if (npc.questKey === 'sully_notice') advanceQuest(2);
                if (npc.questKey === 'blood_totem') advanceQuest(3);
                if (npc.questKey === 'snow_beacon') advanceQuest(4);
                return;
            }
        }
    }
    
    // Check dropped items
    for (let i = droppedItems.length - 1; i >= 0; i--) {
        const item = droppedItems[i];
        const dist = playerPos.distanceTo(item.position);
        if (dist < 3) {
            if (addToInventory(item.weapon)) {
                scene.remove(item.mesh);
                droppedItems.splice(i, 1);
            }
            return;
        }
    }
}

function interactMerchant() {
    if (currentState !== GameState.PLAYING) return;
    const playerPos = player.mesh.position;

    let nearestMerchant = null;
    let nearestDist = Infinity;

    for (const npc of npcs) {
        if (npc.type !== 'merchant') continue;
        const dist = playerPos.distanceTo(npc.position || npc.mesh.position);
        if (dist < (npc.interactionRange || 4) && dist < nearestDist) {
            nearestDist = dist;
            nearestMerchant = npc;
        }
    }

    if (!nearestMerchant) {
        showDialogue('시스템', '근처에 대화 가능한 상인이 없습니다.');
        return;
    }

    const line = nearestMerchant.dialogues[nearestMerchant.dialogueIndex % nearestMerchant.dialogues.length];
    nearestMerchant.dialogueIndex += 1;
    showDialogue(nearestMerchant.name || '상인', line);
    if (nearestMerchant.village === 'sully') {
        storyFlags.talkedSullyMerchant = true;
        advanceQuest(1);
    }
    if (nearestMerchant.village === 'snow') {
        storyFlags.talkedSnowMerchant = true;
        advanceQuest(3);
    }
    setTimeout(() => openShop(nearestMerchant), 450);
}

function openShop(merchant) {
    currentState = GameState.SHOP;
    const shopScreen = document.getElementById('shop-screen');
    const itemsDiv = document.getElementById('shop-items');
    itemsDiv.innerHTML = '';
    
    const title = document.querySelector('#shop-screen h2');
    if (title) title.textContent = `🏪 ${merchant.name}`;

    merchant.shopItems.forEach((item, index) => {
        const div = document.createElement('div');
        div.className = 'shop-item';
        
        if (item.weapon) {
            const weapon = WEAPONS[item.weapon];
            div.innerHTML = `<span style="font-size:24px">${weapon.icon}</span>
                <span>${weapon.name}</span>
                <span class="price">${item.price} 골드</span>`;
            div.onclick = () => buyWeapon(item.weapon, item.price);
        } else if (item.armor) {
            const armor = ARMORS[item.armor];
            div.innerHTML = `<span style="font-size:24px">${armor.icon}</span>
                <span>${armor.name} (방어력 +${armor.defense})</span>
                <span class="price">${item.price} 골드</span>`;
            div.onclick = () => buyArmor(item.armor, item.price);
        } else {
            div.innerHTML = `<span style="font-size:24px">${item.icon}</span>
                <span>${item.name}</span>
                <span class="price">${item.price} 골드</span>`;
            div.onclick = () => buyItem(item.item, item.price);
        }
        
        itemsDiv.appendChild(div);
    });
    
    shopScreen.classList.add('visible');
}

function closeShop() {
    currentState = GameState.PLAYING;
    document.getElementById('shop-screen').classList.remove('visible');
}

function buyWeapon(weaponKey, price) {
    if (player.gold < price) {
        showDialogue('상인', '골드가 부족합니다!');
        return;
    }
    
    const weapon = { ...WEAPONS[weaponKey] };
    if (addToInventory(weapon)) {
        player.gold -= price;
        updateGoldUI();
        showDialogue('상인', `${weapon.name}을(를) 구매했습니다!`);
    } else {
        showDialogue('상인', '인벤토리가 가득 찼습니다!');
    }
}

function buyArmor(armorKey, price) {
    if (player.gold < price) {
        showDialogue('상인', '골드가 부족합니다!');
        return;
    }
    
    const armor = ARMORS[armorKey];
    player.gold -= price;
    player.armorDefense = Math.max(player.armorDefense || 0, armor.defense);
    player.armorName = armor.name;
    updateGoldUI();
    updateInventoryUI();
    showDialogue('상인', `${armor.name}을(를) 장착했습니다! (방어력 +${armor.defense})`);
}

function buyItem(itemType, price) {
    if (player.gold < price) {
        showDialogue('상인', '골드가 부족합니다!');
        return;
    }
    
    player.gold -= price;
    updateGoldUI();
    
    if (itemType === 'heal_potion') {
        player.healPotions++;
        document.getElementById('heal-count').textContent = player.healPotions;
        showDialogue('상인', '치유 물약을 구매했습니다!');
    } else if (itemType === 'buff_potion') {
        player.buffPotions++;
        document.getElementById('buff-count').textContent = player.buffPotions;
        showDialogue('상인', '강화 물약을 구매했습니다!');
    }
}

function addToInventory(weapon) {
    if (weapon.type === 'shield') {
        player.specialSlot = weapon;
        updateInventoryUI();
        return true;
    }
    
    for (let i = 0; i < 7; i++) {
        if (player.inventory[i] === null) {
            player.inventory[i] = weapon;
            updateInventoryUI();
            return true;
        }
    }
    return false;
}

function getRegionByPosition(position) {
    let selected = null;
    let minDist = Infinity;
    for (const [key, region] of Object.entries(REGIONS)) {
        const dist = position.distanceTo(region.center);
        if (dist < region.radius && dist < minDist) {
            selected = key;
            minDist = dist;
        }
    }
    return selected;
}

function isRegionUnlocked(regionKey) {
    return questStage >= (REGION_STAGE_GATE[regionKey] ?? 0);
}

function clampToPlayableArea(position, radius = 1) {
    const left = REGIONS.peace_forest.center.x - REGIONS.peace_forest.radius - 18;
    const right = REGIONS.freedom_field.center.x + REGIONS.freedom_field.radius + 18;
    const top = 130;
    const bottom = -130;
    position.x = Math.max(left + radius, Math.min(right - radius, position.x));
    position.z = Math.max(bottom + radius, Math.min(top - radius, position.z));
}

function resolvePosition(x, z, radius) {
    const result = new THREE.Vector3(x, 0, z);
    clampToPlayableArea(result, radius);

    for (let i = 0; i < 8; i++) {
        let collided = false;
        for (const collider of colliders) {
            if (collider.type === 'circle') {
                const dx = result.x - collider.x;
                const dz = result.z - collider.z;
                const dist = Math.hypot(dx, dz) || 0.0001;
                const minDist = radius + collider.radius;
                if (dist < minDist) {
                    const push = (minDist - dist) + 0.05;
                    result.x += (dx / dist) * push;
                    result.z += (dz / dist) * push;
                    collided = true;
                }
            } else if (collider.type === 'box') {
                const nearestX = Math.max(collider.x - collider.halfW, Math.min(result.x, collider.x + collider.halfW));
                const nearestZ = Math.max(collider.z - collider.halfD, Math.min(result.z, collider.z + collider.halfD));
                const dx = result.x - nearestX;
                const dz = result.z - nearestZ;
                const dist = Math.hypot(dx, dz) || 0.0001;
                if (dist < radius) {
                    const push = (radius - dist) + 0.05;
                    result.x += (dx / dist) * push;
                    result.z += (dz / dist) * push;
                    collided = true;
                }
            }
        }
        clampToPlayableArea(result, radius);
        if (!collided) break;
    }
    return result;
}

function findSafeSpawn(center, minR, maxR) {
    for (let i = 0; i < 30; i++) {
        const angle = Math.random() * Math.PI * 2;
        const dist = minR + Math.random() * (maxR - minR);
        const x = center.x + Math.cos(angle) * dist;
        const z = center.z + Math.sin(angle) * dist;
        const candidate = resolvePosition(x, z, 1.2);
        const region = getRegionByPosition(candidate);
        if (region) return candidate;
    }
    return resolvePosition(center.x + minR, center.z, 1.2);
}

// ==================== DIALOGUE ====================
function showDialogue(name, text) {
    const box = document.getElementById('dialogue-box');
    document.getElementById('dialogue-name').textContent = name;
    document.getElementById('dialogue-text').textContent = text;
    box.classList.add('visible');
    
    setTimeout(() => {
        box.classList.remove('visible');
    }, 3000);
}

function updateQuestUI() {
    const text = document.getElementById('quest-text');
    if (!text) return;
    text.textContent = QUESTS[Math.min(questStage, QUESTS.length - 1)];
}

function advanceQuest(stage) {
    if (stage > questStage) {
        questStage = stage;
        updateQuestUI();
    }
}

// ==================== MAP ====================
function toggleMap() {
    if (currentState === GameState.MAP) {
        currentState = GameState.PLAYING;
        document.getElementById('map-overlay').classList.remove('visible');
    } else {
        currentState = GameState.MAP;
        document.getElementById('map-overlay').classList.add('visible');
        drawMap();
    }
}

function drawMap() {
    const canvas = document.getElementById('map-canvas');
    const ctx = canvas.getContext('2d');
    
    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(0, 0, 600, 400);
    
    // Draw regions
    const mapScale = 2.5;
    const offsetX = 50;
    const offsetZ = 200;
    
    Object.entries(REGIONS).forEach(([key, region]) => {
        const x = region.center.x / mapScale + offsetX;
        const y = region.center.z / mapScale + offsetZ;
        const r = region.radius / mapScale;
        
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = '#' + region.color.toString(16).padStart(6, '0');
        ctx.fill();
        ctx.strokeStyle = '#666';
        ctx.stroke();
        
        ctx.fillStyle = '#ffd700';
        ctx.font = '12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(region.name, x, y + 4);
    });
    
    // Draw player position
    const px = player.mesh.position.x / mapScale + offsetX;
    const py = player.mesh.position.z / mapScale + offsetZ;
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#00ff00';
    ctx.fill();
    ctx.fillStyle = '#00ff00';
    ctx.font = '10px sans-serif';
    ctx.fillText('로키', px, py - 8);

    // Draw NPC markers (merchant: blue)
    npcs.forEach(npc => {
        if (!npc.mesh) return;
        const nx = npc.mesh.position.x / mapScale + offsetX;
        const ny = npc.mesh.position.z / mapScale + offsetZ;

        if (nx < 0 || nx > 600 || ny < 0 || ny > 400) return;

        ctx.beginPath();
        ctx.arc(nx, ny, 4, 0, Math.PI * 2);
        if (npc.type === 'merchant') {
            ctx.fillStyle = '#3b82f6';
        } else {
            ctx.fillStyle = '#66ccff';
        }
        ctx.fill();
    });
    
    // Draw paths
    ctx.strokeStyle = '#5a4a3a';
    ctx.lineWidth = 3;
    const pathPairs = [
        ['peace_forest', 'sully_mountain'],
        ['sully_mountain', 'blood_forest'],
        ['blood_forest', 'snow_mountain'],
        ['snow_mountain', 'freedom_field']
    ];
    pathPairs.forEach(([from, to]) => {
        const fx = REGIONS[from].center.x / mapScale + offsetX;
        const fy = REGIONS[from].center.z / mapScale + offsetZ;
        const tx = REGIONS[to].center.x / mapScale + offsetX;
        const ty = REGIONS[to].center.z / mapScale + offsetZ;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(tx, ty);
        ctx.stroke();
    });
    
    // Legend
    ctx.fillStyle = 'white';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('M 키로 닫기', 10, 390);
}

// ==================== UI UPDATES ====================
function updateHealthUI() {
    const bar = document.getElementById('health-bar');
    const text = document.getElementById('health-text');
    const percent = (player.health / player.maxHealth) * 100;
    bar.style.width = percent + '%';
    text.textContent = `${Math.ceil(player.health)} / ${player.maxHealth}`;
}

function updateGoldUI() {
    document.getElementById('gold-display').textContent = `💰 ${player.gold} 골드`;
}

function updateInventoryUI() {
    for (let i = 0; i < 7; i++) {
        const slot = document.getElementById(`slot-${i + 1}`);
        const iconEl = slot.querySelector('.item-icon');
        const weapon = player.inventory[i];
        iconEl.textContent = weapon ? weapon.icon : '';
    }
    
    const specialSlot = document.getElementById('special-slot');
    const specialIcon = specialSlot.querySelector('.item-icon');
    specialIcon.textContent = player.specialSlot ? player.specialSlot.icon : '';

    const weaponInfo = document.getElementById('weapon-info');
    if (weaponInfo) {
        const weapon = player.inventory[player.activeSlot];
        const name = weapon ? weapon.name : '맨손';
        weaponInfo.textContent = `무기: ${name} | 갑옷: ${player.armorName || '없음'} | 방어력: ${player.armorDefense || 0}`;
    }
}

function updateBossHealthBar(enemy) {
    const container = document.getElementById('boss-health-container');
    const bar = document.getElementById('boss-health');
    const nameEl = document.getElementById('boss-name');
    
    container.classList.add('visible');
    nameEl.textContent = enemy.name;
    bar.style.width = (enemy.health / enemy.maxHealth * 100) + '%';
}

function hideBossHealth() {
    document.getElementById('boss-health-container').classList.remove('visible');
}

function updateRegionDisplay() {
    const playerPos = player.mesh.position;
    let currentRegion = null;
    let minDist = Infinity;
    
    Object.entries(REGIONS).forEach(([key, region]) => {
        const dist = playerPos.distanceTo(region.center);
        if (dist < region.radius && dist < minDist) {
            minDist = dist;
            currentRegion = key;
        }
    });
    
    if (currentRegion && currentRegion !== player.currentRegion) {
        player.currentRegion = currentRegion;
        const regionEl = document.getElementById('region-name');
        regionEl.textContent = REGIONS[currentRegion].name;
        regionEl.classList.add('visible');
        setTimeout(() => regionEl.classList.remove('visible'), 3000);
        
        // Update lighting based on region
        updateRegionLighting(currentRegion);

        if (currentRegion === 'sully_mountain') advanceQuest(1);
        if (currentRegion === 'blood_forest') advanceQuest(2);
        if (currentRegion === 'snow_mountain') advanceQuest(3);
        if (currentRegion === 'freedom_field') advanceQuest(4);
    }
}

function updateRegionLighting(region) {
    switch (region) {
        case 'peace_forest':
            scene.fog.color.setHex(0x1a3d1a);
            dirLight.intensity = 0.8;
            ambientLight.intensity = 0.5;
            break;
        case 'blood_forest':
            scene.fog.color.setHex(0x1a0a0a);
            dirLight.intensity = 0.4;
            dirLight.color.setHex(0xff4444);
            ambientLight.intensity = 0.3;
            break;
        case 'sully_mountain':
            scene.fog.color.setHex(0x2a2a1a);
            dirLight.intensity = 0.9;
            dirLight.color.setHex(0xffffff);
            ambientLight.intensity = 0.5;
            break;
        case 'snow_mountain':
            scene.fog.color.setHex(0xccccdd);
            dirLight.intensity = 1.0;
            dirLight.color.setHex(0xeeeeff);
            ambientLight.intensity = 0.7;
            break;
        case 'freedom_field':
            scene.fog.color.setHex(0x0a0a1a);
            dirLight.intensity = 0.3;
            dirLight.color.setHex(0x6644aa);
            ambientLight.intensity = 0.2;
            break;
    }
}

// ==================== PARTICLES ====================
function createParticleEffect(position, color, count) {
    for (let i = 0; i < count; i++) {
        const geo = new THREE.SphereGeometry(0.1, 4, 4);
        const mat = new THREE.MeshPhongMaterial({ 
            color: color, 
            emissive: color,
            transparent: true
        });
        const particle = new THREE.Mesh(geo, mat);
        particle.position.copy(position);
        particle.position.y += 1;
        scene.add(particle);
        
        particles.push({
            mesh: particle,
            velocity: new THREE.Vector3(
                (Math.random() - 0.5) * 5,
                Math.random() * 5 + 2,
                (Math.random() - 0.5) * 5
            ),
            lifetime: 1 + Math.random()
        });
    }
}

// ==================== GAME LOOP ====================
let lastTime = 0;
const gravity = -25;

function gameLoop(time) {
    requestAnimationFrame(gameLoop);
    
    const deltaTime = Math.min((time - lastTime) / 1000, 0.05);
    lastTime = time;
    
    if (currentState === GameState.PLAYING) {
        updatePlayer(deltaTime);
        updateEnemies(deltaTime);
        updateProjectiles(deltaTime);
        updateParticles(deltaTime);
        updateCamera();
        updateRegionDisplay();
        updateTimers(deltaTime);
        updateMinimap();
        updateSnow(deltaTime);
    }
    
    renderer.render(scene, camera);
}

function updatePlayer(dt) {
    if (!player.mesh) return;
    
    const moveDirection = new THREE.Vector3();
    // Camera forward direction (where camera is looking)
    const camForward = new THREE.Vector3();
    camera.getWorldDirection(camForward);
    camForward.y = 0;
    camForward.normalize();
    
    // Right is perpendicular to forward (cross with up)
    const camRight = new THREE.Vector3();
    camRight.crossVectors(camForward, new THREE.Vector3(0, 1, 0)).normalize().negate();
    
    if (keys['w']) moveDirection.add(camForward);
    if (keys['s']) moveDirection.sub(camForward);
    if (keys['a']) moveDirection.add(camRight);
    if (keys['d']) moveDirection.sub(camRight);

    const runningPressed = settings.runToggle ? player.runLatch : !!keys['shift'];
    player.isRunning = runningPressed && player.stamina > 5 && moveDirection.length() > 0;
    const speedMul = player.isRunning ? 1.65 : 1;
    const staminaDrain = player.isRunning ? 22 : -14;
    player.stamina = Math.max(0, Math.min(player.maxStamina, player.stamina - staminaDrain * dt));
    
    if (moveDirection.length() > 0) {
        const prevPos = player.mesh.position.clone();
        moveDirection.normalize();
        player.mesh.position.x += moveDirection.x * player.speed * speedMul * dt;
        player.mesh.position.z += moveDirection.z * player.speed * speedMul * dt;

        const resolved = resolvePosition(player.mesh.position.x, player.mesh.position.z, 0.9);
        player.mesh.position.x = resolved.x;
        player.mesh.position.z = resolved.z;

        const regionKey = getRegionByPosition(player.mesh.position);
        if (regionKey && !isRegionUnlocked(regionKey)) {
            player.mesh.position.copy(prevPos);
            showDialogue('시스템', `아직 ${REGIONS[regionKey].name} 지역으로 이동할 수 없습니다.`);
        }
        
        // Rotate player to face movement direction
        const targetRotation = Math.atan2(moveDirection.x, moveDirection.z);
        player.mesh.rotation.y = targetRotation;
    }

    clampToPlayableArea(player.mesh.position, 0.9);

    player.moveAmount = moveDirection.length();
    player.animTime += dt * (player.isRunning ? 14 : 8);
    applyPlayerAnimation();
    
    // Gravity & Jump
    player.velocity.y += gravity * dt;
    player.mesh.position.y += player.velocity.y * dt;
    
    if (player.mesh.position.y <= 0) {
        player.mesh.position.y = 0;
        player.velocity.y = 0;
        player.isGrounded = true;
        player.isJumping = false;
    }
    
    // Crosshair
    document.getElementById('crosshair').classList.toggle('visible', player.isAiming);

    const staminaBar = document.getElementById('stamina-bar');
    if (staminaBar) {
        staminaBar.style.width = `${(player.stamina / player.maxStamina) * 100}%`;
    }

    updateInteractionHint();
}

function updateEnemies(dt) {
    const playerPos = player.mesh.position;
    
    enemies.forEach(enemy => {
        if (enemy.isDead) return;
        
        const dist = playerPos.distanceTo(enemy.mesh.position);
        
        // Aggro
        if (dist < enemy.aggroRange) {
            // Move toward player
            const direction = playerPos.clone().sub(enemy.mesh.position).normalize();
            
            if (!enemy.attacking && dist > enemy.range) {
                const prev = enemy.mesh.position.clone();
                enemy.mesh.position.x += direction.x * enemy.speed * dt;
                enemy.mesh.position.z += direction.z * enemy.speed * dt;
                const resolvedEnemy = resolvePosition(enemy.mesh.position.x, enemy.mesh.position.z, enemy.isBoss ? 1.4 : 1.0);
                enemy.mesh.position.x = resolvedEnemy.x;
                enemy.mesh.position.z = resolvedEnemy.z;

                const regionKey = getRegionByPosition(enemy.mesh.position);
                if (!regionKey) {
                    enemy.mesh.position.copy(prev);
                }
            }
            
            // Face player
            enemy.mesh.rotation.y = Math.atan2(direction.x, direction.z);
            
            // Attack
            if (dist < enemy.range && enemy.attackCooldown <= 0 && !enemy.attacking) {
                enemy.attacking = true;
                enemy.windupTimer = enemy.isBoss ? 0.7 : 0.45;
            }
            
            // Show boss health for bosses
            if (enemy.isBoss && dist < enemy.aggroRange) {
                updateBossHealthBar(enemy);
            }
        }
        
        // Cooldown
        if (enemy.attackCooldown > 0) enemy.attackCooldown -= dt;

        if (enemy.attacking) {
            enemy.windupTimer -= dt;
            applyEnemyWindupAnimation(enemy);
            if (enemy.windupTimer <= 0) {
                enemyAttack(enemy);
                enemy.attackCooldown = enemy.isBoss ? 2.1 : 1.5;
                enemy.attacking = false;
                enemy.mesh.rotation.x = 0;
                enemy.mesh.scale.set(1, 1, 1);
            }
        } else {
            applyEnemyIdleAnimation(enemy, dt);
        }
    });
}

function enemyAttack(enemy) {
    let damage = enemy.damage;
    
    // Shield defense
    if (player.holdingShield && player.specialSlot) {
        damage = Math.max(1, damage - player.specialSlot.defense * 0.5);
    }

    damage = Math.max(1, damage - (player.armorDefense || 0) * 0.3);
    
    player.health -= damage;
    updateHealthUI();
    playSfx('hit');
    
    // Screen flash
    document.getElementById('health-bar-container').style.boxShadow = '0 0 20px red';
    setTimeout(() => {
        document.getElementById('health-bar-container').style.boxShadow = 'none';
    }, 200);
    
    if (player.health <= 0) {
        gameOver();
    }
}

function updateProjectiles(dt) {
    for (let i = projectiles.length - 1; i >= 0; i--) {
        const proj = projectiles[i];
        proj.mesh.position.add(proj.direction.clone().multiplyScalar(proj.speed * dt));
        proj.lifetime -= dt;
        
        if (proj.lifetime <= 0) {
            scene.remove(proj.mesh);
            projectiles.splice(i, 1);
            continue;
        }
        
        // Check hit
        for (const enemy of enemies) {
            if (enemy.isDead) continue;
            if (proj.mesh.position.distanceTo(enemy.mesh.position) < 1.5) {
                dealDamageToEnemy(enemy, proj.damage);
                scene.remove(proj.mesh);
                projectiles.splice(i, 1);
                break;
            }
        }
    }
}

function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.mesh.position.add(p.velocity.clone().multiplyScalar(dt));
        p.velocity.y -= 10 * dt;
        p.lifetime -= dt;
        p.mesh.material.opacity = Math.max(0, p.lifetime);
        
        if (p.lifetime <= 0) {
            scene.remove(p.mesh);
            particles.splice(i, 1);
        }
    }
}

function updateTimers(dt) {
    // Attack cooldown
    if (player.attackCooldown > 0) player.attackCooldown -= dt;
    
    // Ultimate cooldown
    if (player.ultimateCooldown > 0) player.ultimateCooldown -= dt;
    if (player.dodgeCooldown > 0) player.dodgeCooldown -= dt;
    
    // Buff timer
    if (player.isBuffed) {
        player.buffTimer -= dt;
        if (player.buffTimer <= 0) {
            player.isBuffed = false;
            document.getElementById('buff-indicator').classList.remove('visible');
        }
    }
}

function updateMinimap() {
    const minimapCanvas = document.getElementById('minimap-canvas');
    const ctx = minimapCanvas.getContext('2d');
    
    ctx.fillStyle = '#111';
    ctx.fillRect(0, 0, 150, 150);
    
    const scale = 0.4;
    const cx = 75;
    const cy = 75;
    const px = player.mesh.position.x;
    const pz = player.mesh.position.z;
    
    // Draw regions
    Object.entries(REGIONS).forEach(([key, region]) => {
        const rx = (region.center.x - px) * scale + cx;
        const ry = (region.center.z - pz) * scale + cy;
        const rr = region.radius * scale;
        
        if (rx > -rr && rx < 150 + rr && ry > -rr && ry < 150 + rr) {
            ctx.beginPath();
            ctx.arc(rx, ry, Math.min(rr, 40), 0, Math.PI * 2);
            ctx.fillStyle = '#' + region.color.toString(16).padStart(6, '0') + '88';
            ctx.fill();
        }
    });
    
    // Draw enemies
    enemies.forEach(enemy => {
        if (enemy.isDead) return;
        const ex = (enemy.mesh.position.x - px) * scale + cx;
        const ey = (enemy.mesh.position.z - pz) * scale + cy;
        if (ex > 0 && ex < 150 && ey > 0 && ey < 150) {
            ctx.beginPath();
            ctx.arc(ex, ey, 2, 0, Math.PI * 2);
            ctx.fillStyle = enemy.isBoss ? '#ff0000' : '#ff4444';
            ctx.fill();
        }
    });
    
    // Draw NPCs
    npcs.forEach(npc => {
        if (!npc.mesh) return;
        const nx = (npc.mesh.position.x - px) * scale + cx;
        const ny = (npc.mesh.position.z - pz) * scale + cy;
        if (nx > 0 && nx < 150 && ny > 0 && ny < 150) {
            ctx.beginPath();
            ctx.arc(nx, ny, 2, 0, Math.PI * 2);
            ctx.fillStyle = npc.type === 'merchant' ? '#3b82f6' : '#66ccff';
            ctx.fill();
        }
    });

    // Draw player
    ctx.beginPath();
    ctx.arc(cx, cy, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#00ff00';
    ctx.fill();
}

function updateSnow(dt) {
    scene.children.forEach(obj => {
        if (obj.userData && obj.userData.type === 'snow') {
            const positions = obj.geometry.attributes.position.array;
            for (let i = 0; i < positions.length; i += 3) {
                positions[i + 1] -= 3 * dt;
                if (positions[i + 1] < 0) {
                    positions[i + 1] = 30;
                }
            }
            obj.geometry.attributes.position.needsUpdate = true;
        }
    });
}

// ==================== GAME STATE MANAGEMENT ====================
function startGame() {
    document.getElementById('title-screen').style.display = 'none';
    currentState = GameState.PLAYING;
    gameStarted = true;
    
    // Initialize
    createPlayer();
    createWorld();
    
    // Give starting items
    player.specialSlot = WEAPONS.peace_shield;
    updateInventoryUI();
    updateHealthUI();
    updateGoldUI();
    updateQuestUI();
    initAudio();
    startBgm();
    setupSettingsBindings();
    
    // Show minimap
    document.getElementById('minimap').classList.add('visible');
    
    // Starting dialogue
    setTimeout(() => {
        showDialogue('로키', '평화의 숲... 내 고향이 파괴되었다. 류크를 찾아 복수해야 한다.');
    }, 1000);
    
    // Start game loop
    lastTime = performance.now();
    requestAnimationFrame(gameLoop);
    console.log('Game started! Scene children:', scene.children.length);
}

function resumeGame() {
    currentState = GameState.PLAYING;
    document.getElementById('menu-screen').classList.remove('visible');
}

function goToTitle() {
    location.reload();
}

function showControlsHelp() {
    document.getElementById('controls-help').classList.add('visible');
}

function hideControlsHelp() {
    document.getElementById('controls-help').classList.remove('visible');
}

function gameOver() {
    currentState = GameState.GAME_OVER;
    const endScreen = document.getElementById('game-end');
    endScreen.className = 'visible defeat';
    document.getElementById('end-title').textContent = '사망';
    document.getElementById('end-text').textContent = '로키가 쓰러졌다...';
    endScreen.style.display = 'flex';
}

function gameVictory() {
    currentState = GameState.VICTORY;
    const endScreen = document.getElementById('game-end');
    endScreen.className = 'visible victory';
    document.getElementById('end-title').textContent = '승리!';
    document.getElementById('end-text').textContent = '류크를 물리쳤다! 세계에 평화가 찾아왔다.';
    endScreen.style.display = 'flex';
}

function toggleSettings() {
    if (currentState === GameState.SHOP) closeShop();
    const panel = document.getElementById('settings-panel');
    if (!panel) return;
    panel.classList.toggle('visible');
}

function setupSettingsBindings() {
    const sensitivity = document.getElementById('setting-sensitivity');
    const cameraDistanceSlider = document.getElementById('setting-camera-distance');
    const bgm = document.getElementById('setting-bgm');
    const sfx = document.getElementById('setting-sfx');
    const runToggle = document.getElementById('setting-run-toggle');

    if (!sensitivity || sensitivity.dataset.bound === '1') return;
    sensitivity.dataset.bound = '1';

    sensitivity.value = String(settings.mouseSensitivity);
    cameraDistanceSlider.value = String(settings.cameraDistance);
    bgm.value = String(settings.bgmVolume);
    sfx.value = String(settings.sfxVolume);
    runToggle.checked = settings.runToggle;

    sensitivity.addEventListener('input', () => settings.mouseSensitivity = parseFloat(sensitivity.value));
    cameraDistanceSlider.addEventListener('input', () => {
        settings.cameraDistance = parseFloat(cameraDistanceSlider.value);
        cameraDistance = settings.cameraDistance;
    });
    bgm.addEventListener('input', () => {
        settings.bgmVolume = parseFloat(bgm.value);
        if (audioState.bgmGain) audioState.bgmGain.gain.value = settings.bgmVolume;
    });
    sfx.addEventListener('input', () => {
        settings.sfxVolume = parseFloat(sfx.value);
        if (audioState.sfxGain) audioState.sfxGain.gain.value = settings.sfxVolume;
    });
    runToggle.addEventListener('change', () => settings.runToggle = runToggle.checked);
}

function initAudio() {
    if (audioState.initialized) return;
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const master = ctx.createGain();
    const bgmGain = ctx.createGain();
    const sfxGain = ctx.createGain();
    master.gain.value = 0.9;
    bgmGain.gain.value = settings.bgmVolume;
    sfxGain.gain.value = settings.sfxVolume;
    bgmGain.connect(master);
    sfxGain.connect(master);
    master.connect(ctx.destination);
    audioState.context = ctx;
    audioState.master = master;
    audioState.bgmGain = bgmGain;
    audioState.sfxGain = sfxGain;
    audioState.initialized = true;
}

function startBgm() {
    if (!audioState.initialized || audioState.bgmOsc) return;
    const osc = audioState.context.createOscillator();
    const lfo = audioState.context.createOscillator();
    const lfoGain = audioState.context.createGain();
    osc.type = 'triangle';
    osc.frequency.value = 146.83;
    lfo.type = 'sine';
    lfo.frequency.value = 0.08;
    lfoGain.gain.value = 18;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    osc.connect(audioState.bgmGain);
    osc.start();
    lfo.start();
    audioState.bgmOsc = osc;
    audioState.bgmLfo = lfo;
}

function playSfx(kind) {
    if (!audioState.initialized) return;
    const now = audioState.context.currentTime;
    const osc = audioState.context.createOscillator();
    const gain = audioState.context.createGain();
    osc.connect(gain);
    gain.connect(audioState.sfxGain);
    osc.type = 'square';

    if (kind === 'attack') {
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(120, now + 0.08);
        gain.gain.setValueAtTime(0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    } else if (kind === 'hit') {
        osc.frequency.setValueAtTime(90, now);
        osc.frequency.exponentialRampToValueAtTime(50, now + 0.12);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    } else if (kind === 'jump') {
        osc.frequency.setValueAtTime(260, now);
        osc.frequency.exponentialRampToValueAtTime(420, now + 0.12);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    } else if (kind === 'heal') {
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.exponentialRampToValueAtTime(520, now + 0.2);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    } else if (kind === 'buff') {
        osc.frequency.setValueAtTime(180, now);
        osc.frequency.exponentialRampToValueAtTime(360, now + 0.2);
        gain.gain.setValueAtTime(0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    } else if (kind === 'ultimate') {
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.exponentialRampToValueAtTime(40, now + 0.35);
        gain.gain.setValueAtTime(0.22, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
    } else if (kind === 'dodge') {
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(240, now + 0.1);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
    } else {
        osc.frequency.setValueAtTime(240, now);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    }

    osc.start(now);
    osc.stop(now + 0.4);
}

function applyPlayerAnimation() {
    if (!player.mesh || player.mesh.children.length < 7) return;
    if (!playerParts.leftArm) {
        playerParts.body = player.mesh.children[0];
        playerParts.leftArm = player.mesh.children[3];
        playerParts.rightArm = player.mesh.children[4];
        playerParts.leftLeg = player.mesh.children[5];
        playerParts.rightLeg = player.mesh.children[6];
    }

    const motion = Math.min(1, player.moveAmount);
    const swing = Math.sin(player.animTime) * 0.6 * motion;
    const armAttack = player.isAttacking ? 0.8 : 0;

    playerParts.leftLeg.rotation.x = swing;
    playerParts.rightLeg.rotation.x = -swing;
    playerParts.leftArm.rotation.x = -swing - armAttack;
    playerParts.rightArm.rotation.x = swing + armAttack;
    playerParts.body.rotation.z = player.isDodging ? 0.2 : Math.sin(player.animTime * 0.5) * 0.04 * motion;
}

function applyEnemyIdleAnimation(enemy, dt) {
    enemy.animTime += dt * (enemy.type === 'goblin' ? 4 : 2.5);
    enemy.mesh.position.y = Math.max(0, Math.sin(enemy.animTime) * 0.04);
}

function applyEnemyWindupAnimation(enemy) {
    const intensity = enemy.isBoss ? 0.35 : 0.25;
    enemy.mesh.rotation.x = -intensity;
    enemy.mesh.scale.set(1.06, 0.94, 1.06);
    if (enemy.windupTimer <= 0.05) {
        enemy.mesh.rotation.x = 0;
        enemy.mesh.scale.set(1, 1, 1);
    }
}

function spawnJesNearPlayer() {
    if (jesNpc || !player.questFlags.gorukDefeated) return;
    const group = new THREE.Group();
    const bodyGeo = makeCapsule(0.35, 0.95, 4, 8);
    const bodyMat = new THREE.MeshPhongMaterial({ color: 0x4c5a7b });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 1.1;
    group.add(body);
    const headGeo = new THREE.SphereGeometry(0.24, 8, 8);
    const headMat = new THREE.MeshPhongMaterial({ color: 0xffdbac });
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.y = 1.9;
    group.add(head);

    group.position.copy(player.mesh.position.clone().add(new THREE.Vector3(2, 0, 2)));
    scene.add(group);
    jesNpc = {
        mesh: group,
        type: 'jes',
        position: group.position,
        interactionRange: 3.5
    };
    npcs.push(jesNpc);
    showDialogue('제스', '살려줘서 고마워요. 당신과 함께하겠습니다.');
}

function spawnQuestObjects() {
    const objects = [
        { key: 'peace_relic', region: 'peace_forest', x: REGIONS.peace_forest.center.x + 14, z: REGIONS.peace_forest.center.z + 8, label: '부서진 유품 조사' },
        { key: 'sully_notice', region: 'sully_mountain', x: REGIONS.sully_mountain.center.x + 10, z: REGIONS.sully_mountain.center.z - 12, label: '의뢰 게시판 조사' },
        { key: 'blood_totem', region: 'blood_forest', x: REGIONS.blood_forest.center.x - 12, z: REGIONS.blood_forest.center.z + 10, label: '피의 토템 파괴' },
        { key: 'snow_beacon', region: 'snow_mountain', x: REGIONS.snow_mountain.center.x + 15, z: REGIONS.snow_mountain.center.z + 4, label: '봉화 점화' }
    ];

    for (const obj of objects) {
        const safe = resolvePosition(obj.x, obj.z, 1.0);
        const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(1, 1.5, 1),
            new THREE.MeshPhongMaterial({ color: 0x33ccaa, emissive: 0x114433 })
        );
        mesh.position.set(safe.x, 0.75, safe.z);
        scene.add(mesh);
        npcs.push({
            mesh,
            type: 'quest_object',
            questKey: obj.key,
            label: obj.label,
            region: obj.region,
            completed: false,
            interactionRange: 3,
            position: mesh.position
        });
        colliders.push({ type: 'box', x: safe.x, z: safe.z, halfW: 0.9, halfD: 0.9 });
    }
}

function updateInteractionHint() {
    if (!settings.showHints || !player.mesh) return;
    let hint = '';
    const playerPos = player.mesh.position;

    for (const npc of npcs) {
        const dist = playerPos.distanceTo(npc.position || npc.mesh.position);
        if (dist < (npc.interactionRange || 4) + 1.5) {
            if (npc.type === 'merchant') hint = '=: 상인과 대화 / 상점 열기';
            else if (npc.type === 'villager') hint = 'X: 주민과 대화';
            else if (npc.type === 'jes') hint = 'X: 제스와 대화';
            else if (npc.type === 'memorial') hint = 'X: 기념비 조사';
            break;
        }
    }

    const weaponInfo = document.getElementById('weapon-info');
    if (weaponInfo) {
        const weapon = player.inventory[player.activeSlot];
        const base = `무기: ${weapon ? weapon.name : '맨손'}`;
        const armor = `갑옷: ${player.armorName || '없음'}`;
        const defense = `방어력: ${player.armorDefense || 0}`;
        weaponInfo.textContent = hint ? `${base} | ${armor} | ${defense} | ${hint}` : `${base} | ${armor} | ${defense}`;
    }
}

// ==================== WINDOW RESIZE ====================
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// Initial render to ensure canvas is not blank
renderer.render(scene, camera);

// ==================== MINIMAP TOGGLE ====================
// Minimap always visible during gameplay

// ==================== GLOBAL FUNCTIONS FOR HTML BUTTONS ====================
window.startGame = startGame;
window.resumeGame = resumeGame;
window.goToTitle = goToTitle;
window.showControlsHelp = showControlsHelp;
window.hideControlsHelp = hideControlsHelp;
window.closeShop = closeShop;
window.toggleSettings = toggleSettings;
