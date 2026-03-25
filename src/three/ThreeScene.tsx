import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { INGREDIENTS, INGREDIENT_LIST } from '../game/data'
import type { IngredientId, Order } from '../game/types'
import Ammo from 'ammojs-typed'

type Props = {
  running: boolean
  nowMs: number
  order: Order | null
  plate: IngredientId[]
  onAddIngredient: (id: IngredientId) => void
}

export default function ThreeScene({ running, order, plate, onAddIngredient }: Props) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const onAddRef = useRef(onAddIngredient)
  onAddRef.current = onAddIngredient
  const runningRef = useRef(running)
  runningRef.current = running
  const plateRef = useRef<IngredientId[]>(plate)
  plateRef.current = plate

  const toppingsGroupRef = useRef<THREE.Group | null>(null)

  const ingredientBins = useMemo(() => {
    // Keep the 3D station compact: show a curated subset.
    const preferred: IngredientId[] = [
      'bun',
      'rice',
      'noodles',
      'lettuce',
      'tomato',
      'onion',
      'mushroom',
      'garlic',
      'cheese',
      'tofu',
      'chicken',
      'beef',
      'salmon',
      'shrimp',
      'soySauce',
      'sesameSeeds',
      'peanut',
      'chili',
      'ketchup',
      'mayo',
    ]
    const asSet = new Set(preferred)
    const fallback = INGREDIENT_LIST.map((x) => x.id).filter((x) => !asSet.has(x))
    return [...preferred, ...fallback].slice(0, 20)
  }, [])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    let cancelled = false

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0x0b0f16)

    const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1000)
    camera.position.set(2.2, 1.6, 2.2)
    camera.lookAt(0, 0, 0)

    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    host.appendChild(renderer.domElement)

    const light = new THREE.DirectionalLight(0xffffff, 1.2)
    light.position.set(3, 4, 2)
    scene.add(light)
    scene.add(new THREE.AmbientLight(0xffffff, 0.25))

    // Countertop
    const counterGeo = new THREE.BoxGeometry(3.4, 0.2, 2.4)
    const counterMat = new THREE.MeshStandardMaterial({ color: 0x1b2431, roughness: 0.85, metalness: 0.15 })
    const counter = new THREE.Mesh(counterGeo, counterMat)
    counter.position.set(0, -0.2, 0)
    scene.add(counter)

    // Plate
    const plateGeo = new THREE.CylinderGeometry(0.55, 0.62, 0.08, 32)
    const plateMat = new THREE.MeshStandardMaterial({ color: 0xe8eef6, roughness: 0.35, metalness: 0.05 })
    const plateMesh = new THREE.Mesh(plateGeo, plateMat)
    plateMesh.position.set(-0.2, -0.06, 0.1)
    plateMesh.rotation.x = Math.PI * 0.5
    scene.add(plateMesh)

    // Ammo physics (async init)
    let ammo: typeof Ammo | null = null
    let physicsWorld: Ammo.btDiscreteDynamicsWorld | null = null
    const rigidBodies: Array<{ mesh: THREE.Mesh; body: Ammo.btRigidBody }> = []
    const dynamicIngredients: Array<{ id: IngredientId; mesh: THREE.Mesh; body: Ammo.btRigidBody }> = []

    // Ingredient bins (clickable)
    const binGeo = new THREE.BoxGeometry(0.28, 0.18, 0.28)
    const binsGroup = new THREE.Group()
    binsGroup.position.set(0.55, 0.02, 0.2)
    scene.add(binsGroup)

    const binMeshes: THREE.Mesh[] = []
    const cols = 5
    ingredientBins.forEach((id, idx) => {
      const ing = INGREDIENTS[id]
      const mat = new THREE.MeshStandardMaterial({ color: ing.color, roughness: 0.55, metalness: 0.05 })
      const mesh = new THREE.Mesh(binGeo, mat)
      mesh.position.set((idx % cols) * 0.34, 0, Math.floor(idx / cols) * -0.34)
      mesh.userData = { ingredientId: id }
      binsGroup.add(mesh)
      binMeshes.push(mesh)
    })

    // Plate toppings group (driven by React state via refs below)
    const toppingsGroup = new THREE.Group()
    toppingsGroup.name = 'toppingsGroup'
    toppingsGroup.position.set(plateMesh.position.x, 0.02, plateMesh.position.z)
    scene.add(toppingsGroup)
    toppingsGroupRef.current = toppingsGroup

    const makeTopping = (id: IngredientId, idx: number) => {
      const ing = INGREDIENTS[id]
      const geo = new THREE.SphereGeometry(0.08, 16, 16)
      const mat = new THREE.MeshStandardMaterial({ color: ing.color, roughness: 0.6, metalness: 0.03 })
      const m = new THREE.Mesh(geo, mat)
      const angle = (idx * 0.8) % (Math.PI * 2)
      const radius = 0.22 + ((idx % 4) * 0.04)
      m.position.set(Math.cos(angle) * radius, 0.03 + (idx % 3) * 0.025, Math.sin(angle) * radius)
      return m
    }

    const syncToppings = () => {
      // Dispose old toppings
      toppingsGroup.traverse((obj: THREE.Object3D) => {
        if (!(obj instanceof THREE.Mesh)) return
        obj.geometry.dispose()
        ;(obj.material as THREE.Material).dispose()
      })
      while (toppingsGroup.children.length) toppingsGroup.remove(toppingsGroup.children[0]!)
      // Add new toppings
      plateRef.current.forEach((id, idx) => toppingsGroup.add(makeTopping(id, idx)))
    }
    syncToppings()

    const raycaster = new THREE.Raycaster()
    const ndc = new THREE.Vector2()
    const onPointerDown = (ev: PointerEvent) => {
      if (!runningRef.current) return
      const rect = renderer.domElement.getBoundingClientRect()
      ndc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1
      ndc.y = -(((ev.clientY - rect.top) / rect.height) * 2 - 1)
      raycaster.setFromCamera(ndc, camera)
      const hits = raycaster.intersectObjects(binMeshes, false)
      const hit = hits[0]?.object
      const id = hit?.userData?.ingredientId as IngredientId | undefined
      if (id) onAddRef.current(id)
    }
    renderer.domElement.addEventListener('pointerdown', onPointerDown)

    const initAmmo = async () => {
      ammo = await Ammo()
      if (cancelled) return

      const collisionConfig = new ammo.btDefaultCollisionConfiguration()
      const dispatcher = new ammo.btCollisionDispatcher(collisionConfig)
      const broadphase = new ammo.btDbvtBroadphase()
      const solver = new ammo.btSequentialImpulseConstraintSolver()
      physicsWorld = new ammo.btDiscreteDynamicsWorld(dispatcher, broadphase, solver, collisionConfig)
      physicsWorld.setGravity(new ammo.btVector3(0, -9.81, 0))

      const addStaticBox = (center: THREE.Vector3, halfExtents: THREE.Vector3) => {
        if (!ammo || !physicsWorld) return
        const shape = new ammo.btBoxShape(new ammo.btVector3(halfExtents.x, halfExtents.y, halfExtents.z))
        const transform = new ammo.btTransform()
        transform.setIdentity()
        transform.setOrigin(new ammo.btVector3(center.x, center.y, center.z))
        const motionState = new ammo.btDefaultMotionState(transform)
        const localInertia = new ammo.btVector3(0, 0, 0)
        const rbInfo = new ammo.btRigidBodyConstructionInfo(0, motionState, shape, localInertia)
        const body = new ammo.btRigidBody(rbInfo)
        physicsWorld.addRigidBody(body)
        rigidBodies.push({ mesh: new THREE.Mesh(), body })
      }

      // Countertop collider: match counter mesh (3.4 x 0.2 x 2.4) at y=-0.2
      addStaticBox(counter.position, new THREE.Vector3(1.7, 0.1, 1.2))

      // Plate "bowl": floor + 4 low walls to keep ingredients in.
      const plateCenter = new THREE.Vector3(plateMesh.position.x, -0.02, plateMesh.position.z)
      addStaticBox(plateCenter, new THREE.Vector3(0.42, 0.02, 0.42))
      const wallY = plateCenter.y + 0.06
      const wallT = 0.04
      const wallH = 0.08
      const wallL = 0.48
      addStaticBox(new THREE.Vector3(plateCenter.x + wallL, wallY, plateCenter.z), new THREE.Vector3(wallT, wallH, 0.46))
      addStaticBox(new THREE.Vector3(plateCenter.x - wallL, wallY, plateCenter.z), new THREE.Vector3(wallT, wallH, 0.46))
      addStaticBox(new THREE.Vector3(plateCenter.x, wallY, plateCenter.z + wallL), new THREE.Vector3(0.46, wallH, wallT))
      addStaticBox(new THREE.Vector3(plateCenter.x, wallY, plateCenter.z - wallL), new THREE.Vector3(0.46, wallH, wallT))
    }
    void initAmmo()

    const spawnIngredientPhysics = (id: IngredientId, spawnPos: THREE.Vector3, impulse: THREE.Vector3) => {
      if (!ammo || !physicsWorld) return
      const ing = INGREDIENTS[id]
      const radius = 0.08
      const geo = new THREE.SphereGeometry(radius, 18, 18)
      const mat = new THREE.MeshStandardMaterial({ color: ing.color, roughness: 0.55, metalness: 0.03 })
      const mesh = new THREE.Mesh(geo, mat)
      mesh.position.copy(spawnPos)
      scene.add(mesh)

      const shape = new ammo.btSphereShape(radius)
      const transform = new ammo.btTransform()
      transform.setIdentity()
      transform.setOrigin(new ammo.btVector3(spawnPos.x, spawnPos.y, spawnPos.z))
      const motionState = new ammo.btDefaultMotionState(transform)
      const mass = 0.25
      const localInertia = new ammo.btVector3(0, 0, 0)
      shape.calculateLocalInertia(mass, localInertia)
      const rbInfo = new ammo.btRigidBodyConstructionInfo(mass, motionState, shape, localInertia)
      const body = new ammo.btRigidBody(rbInfo)
      body.setRestitution(0.25)
      body.setFriction(0.7)
      physicsWorld.addRigidBody(body)

      body.applyCentralImpulse(new ammo.btVector3(impulse.x, impulse.y, impulse.z))
      dynamicIngredients.push({ id, mesh, body })
    }

    const resize = () => {
      const { width, height } = host.getBoundingClientRect()
      renderer.setSize(Math.max(1, Math.floor(width)), Math.max(1, Math.floor(height)), false)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
    }
    resize()

    let raf = 0
    let lastTs = performance.now()
    const animate = () => {
      const ts = performance.now()
      const dt = Math.min(0.033, (ts - lastTs) / 1000)
      lastTs = ts

      // subtle idle motion
      binsGroup.rotation.y = Math.sin(Date.now() * 0.0006) * 0.03

      // Convert plate state into physics ingredients (spawn/remove)
      if (physicsWorld && ammo) {
        // remove extras (plate shortened/cleared)
        while (dynamicIngredients.length > plateRef.current.length) {
          const it = dynamicIngredients.pop()!
          physicsWorld.removeRigidBody(it.body)
          scene.remove(it.mesh)
          it.mesh.geometry.dispose()
          ;(it.mesh.material as THREE.Material).dispose()
          // Ammo allocations are left to Ammo's internal heap; keeping it simple for now.
        }
        // spawn new ones
        for (let i = dynamicIngredients.length; i < plateRef.current.length; i++) {
          const id = plateRef.current[i]!
          // spawn from the bins area, "toss" towards plate
          const spawnPos = new THREE.Vector3(0.95, 0.35, 0.15)
          const target = new THREE.Vector3(plateMesh.position.x, 0.1, plateMesh.position.z)
          const dir = target.clone().sub(spawnPos).normalize()
          const impulse = dir.multiplyScalar(1.15).add(new THREE.Vector3(0, 0.55, 0))
          spawnIngredientPhysics(id, spawnPos, impulse)
        }

        physicsWorld.stepSimulation(dt, 8)

        const trans = new ammo.btTransform()
        for (const it of dynamicIngredients) {
          const ms = it.body.getMotionState()
          if (!ms) continue
          ms.getWorldTransform(trans)
          const o = trans.getOrigin()
          const r = trans.getRotation()
          it.mesh.position.set(o.x(), o.y(), o.z())
          it.mesh.quaternion.set(r.x(), r.y(), r.z(), r.w())
        }
      }

      // keep toppings synced (cheap at this scale)
      // only resync when plate size changes (fast check)
      if ((toppingsGroup as any).__plateLen !== plateRef.current.length) {
        ;(toppingsGroup as any).__plateLen = plateRef.current.length
        syncToppings()
      }
      renderer.render(scene, camera)
      raf = window.requestAnimationFrame(animate)
    }
    animate()

    const onResize = () => resize()
    window.addEventListener('resize', onResize)

    return () => {
      cancelled = true
      window.removeEventListener('resize', onResize)
      window.cancelAnimationFrame(raf)

      renderer.domElement.removeEventListener('pointerdown', onPointerDown)

      counterGeo.dispose()
      counterMat.dispose()
      plateGeo.dispose()
      plateMat.dispose()
      binGeo.dispose()
      for (const m of binMeshes) (m.material as THREE.Material).dispose()

      // toppings geometries/materials
      toppingsGroup.traverse((obj: THREE.Object3D) => {
        if (!(obj instanceof THREE.Mesh)) return
        obj.geometry.dispose()
        ;(obj.material as THREE.Material).dispose()
      })
      toppingsGroupRef.current = null

      // dispose physics ingredient meshes
      for (const it of dynamicIngredients) {
        scene.remove(it.mesh)
        it.mesh.geometry.dispose()
        ;(it.mesh.material as THREE.Material).dispose()
      }
      renderer.dispose()

      if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement)
    }
  }, [ingredientBins])

  return (
    <section className="panel">
      <div className="canvasHost" ref={hostRef}>
        <div className="hint">
          {running ? (
            <>
              Click a bin to add an ingredient. {order ? <span className="hintStrong">{order.recipe.name}</span> : null}
            </>
          ) : (
            <>Click Start to begin.</>
          )}
        </div>
      </div>
    </section>
  )
}

