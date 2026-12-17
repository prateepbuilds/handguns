using System;
using System.Collections;
using System.Collections.Generic;
using System.Xml;
using ShootAR.Enemies;
using UnityEngine;

namespace ShootAR {
	public class Spawner : MonoBehaviour
	{
		public const int MAX_ACTIVE_ENEMIES = 15;
		private const float POOL_WAIT_INTERVAL = 0.5f;
		private const float MIN_SPAWN_RATE = 0.75f;

		private static GameState gameState;

		[SerializeField] private Type objectToSpawn;
		[SerializeField] private float maxDistanceToSpawn;
		[SerializeField] private float minDistanceToSpawn;
#pragma warning disable CS0649
		[SerializeField] private AudioClip spawnSfx;
#pragma warning restore CS0649

		private AudioSource audioPlayer;
		private Coroutine lastSpawnCall;

		public Type ObjectToSpawn {
			get => objectToSpawn;
			private set => objectToSpawn = value;
		}

		/// <summary>
		/// Time interval between each spawn in seconds.
		/// </summary>
		public float SpawnRate { get; set; }

		/// <summary>
		/// Initial delay before spawning the first object in seconds.
		/// </summary>
		public float InitialDelay { get; private set; }

		public float MaxDistanceToSpawn {
			get => maxDistanceToSpawn;
			private set => maxDistanceToSpawn = value;
		}

		public float MinDistanceToSpawn {
			get => minDistanceToSpawn;
			private set => minDistanceToSpawn = value;
		}

		/// <summary>
		/// Number of objects to spawn during this wave.
		/// </summary>
		public int SpawnLimit { get; private set; }

		/// <summary>
		/// Count of instances spawned since StartSpawning was called.
		/// </summary>
		public int SpawnCount { get; private set; }

		public bool IsSpawning { get; private set; }

		public struct SpawnConfig
		{
			public readonly Type type;
			public readonly int limit;
			public readonly float rate;
			public readonly float delay;
			public readonly float maxDistance;
			public readonly float minDistance;

			public SpawnConfig(
				Type type, int limit, float rate, float delay,
				float minDistance, float maxDistance) {
				this.type = type;
				this.limit = limit;
				this.rate = rate;
				this.delay = delay;
				this.minDistance = minDistance;
				this.maxDistance = Mathf.Max(minDistance, maxDistance);
			}
		}

		private void Awake() {
			if (SpawnLimit <= 0)
				SpawnLimit = 1;
		}

		public static Spawner Create(
			Type objectToSpawn = null, int spawnLimit = 1,
			float initialDelay = 0f, float spawnRate = 1f,
			float maxDistanceToSpawn = 20f,
			float minDistanceToSpawn = 10f,
			GameState state = null) {
			Spawner spawner =
				new GameObject(nameof(Spawner)).AddComponent<Spawner>();

			spawner.Configure(
				objectToSpawn, spawnLimit, spawnRate,
				initialDelay, minDistanceToSpawn, maxDistanceToSpawn);
			gameState = state;
			spawner.OnEnable();

			return spawner;
		}

		public void Configure(
			Type type, int limit,
			float rate, float delay,
			float minDistance, float maxDistance) {
			ObjectToSpawn = type;
			SpawnLimit = Mathf.Clamp(limit, 0, Spawnable.GLOBAL_SPAWN_LIMIT);
			SpawnRate = Mathf.Max(MIN_SPAWN_RATE, rate);
			InitialDelay = Mathf.Max(0f, delay);
			MinDistanceToSpawn = Mathf.Max(1f, minDistance);
			MaxDistanceToSpawn = Mathf.Max(MinDistanceToSpawn, maxDistance);
		}

		public void Configure(SpawnConfig config) =>
			Configure(
				config.type, config.limit, config.rate,
				config.delay, config.minDistance, config.maxDistance);

		private void Start() {
			if (spawnSfx != null) {
				audioPlayer = gameObject.AddComponent<AudioSource>();
				audioPlayer.clip = spawnSfx;
				audioPlayer.volume = 0.2f;
			}

			if (gameState == null)
				gameState = FindObjectOfType<GameState>();
		}

		private void OnEnable() {
			if (gameState != null) {
				gameState.OnGameOver += StopSpawning;
				gameState.OnRoundWon += StopSpawning;
			}
		}

		private void OnDisable() {
			if (gameState != null) {
				gameState.OnGameOver -= StopSpawning;
				gameState.OnRoundWon -= StopSpawning;
			}
		}

		private IEnumerator Spawn() {
			if (SpawnLimit <= 0) {
				StopSpawning();
				yield break;
			}

			yield return new WaitForSeconds(InitialDelay);

			int effectiveLimit =
				Mathf.Min(SpawnLimit, Spawnable.GLOBAL_SPAWN_LIMIT);
			bool spawnsEnemy = objectToSpawn != null
				&& objectToSpawn.IsSubclassOf(typeof(Enemy));

			while (IsSpawning && SpawnCount < effectiveLimit) {
				yield return new WaitForSeconds(SpawnRate);
				if (!IsSpawning)
					break;

				while (IsSpawning && spawnsEnemy
					&& Enemy.ActiveEnemyCount >= MAX_ACTIVE_ENEMIES) {
					yield return new WaitForSeconds(POOL_WAIT_INTERVAL);
				}

				if (!IsSpawning)
					break;

				Vector3 spawnPosition = PickSpawnPosition();
				transform.localPosition = spawnPosition;
				transform.localRotation =
					Quaternion.LookRotation(-spawnPosition);

				if (!TryInstantiateConfiguredObject()) {
					yield return new WaitForSeconds(POOL_WAIT_INTERVAL);
					continue;
				}

				if (Spawnable.Pool<Portal>.Instance.Count > 0)
					InstantiateSpawnable<Portal>();

				if (audioPlayer != null && spawnSfx != null)
					audioPlayer.Play();

				SpawnCount++;
			}

			StopSpawning();
		}

		private Vector3 PickSpawnPosition() {
			float r = UnityEngine.Random.Range(
				minDistanceToSpawn, maxDistanceToSpawn);
			float theta = UnityEngine.Random.Range(0f, Mathf.PI);
			float phi = UnityEngine.Random.Range(0f, 2f * Mathf.PI);

			float sinTheta = Mathf.Sin(theta);
			float x = r * sinTheta * Mathf.Cos(phi);
			float y = r * sinTheta * Mathf.Sin(phi);
			float z = r * Mathf.Cos(theta);

			return new Vector3(x, y, z);
		}

		private bool TryInstantiateConfiguredObject() {
			if (objectToSpawn == typeof(Crasher))
				return InstantiateSpawnable<Crasher>();
			if (objectToSpawn == typeof(Drone))
				return InstantiateSpawnable<Drone>();
			if (objectToSpawn == typeof(BulletCapsule))
				return InstantiateSpawnable<BulletCapsule>();
			if (objectToSpawn == typeof(ArmorCapsule))
				return InstantiateSpawnable<ArmorCapsule>();
			if (objectToSpawn == typeof(HealthCapsule))
				return InstantiateSpawnable<HealthCapsule>();
			if (objectToSpawn == typeof(PowerUpCapsule))
				return InstantiateSpawnable<PowerUpCapsule>();

			throw new UnityException("Unrecognised type of Spawnable");
		}

		private bool InstantiateSpawnable<T>() where T : Spawnable {
			T spawned = Spawnable.Pool<T>.Instance.RequestObject();
			if (spawned == null)
				return false;

			spawned.transform.position = transform.localPosition;
			spawned.transform.rotation = transform.localRotation;
			spawned.gameObject.SetActive(true);
			return true;
		}

		/// <summary>
		/// Start a <see cref="Spawn"/> coroutine.
		/// </summary>
		public void StartSpawning() {
			if (IsSpawning)
				StopSpawning();

			SpawnCount = 0;
			IsSpawning = true;
			lastSpawnCall = StartCoroutine(Spawn());
		}

		public void StartSpawning(
			Type type, int limit, float rate,
			float delay, float minDistance, float maxDistance) {
			Configure(type, limit, rate, delay, minDistance, maxDistance);
			StartSpawning();
		}

		public void StartSpawning(SpawnConfig config) {
			Configure(config);
			StartSpawning();
		}

		public void StopSpawning() {
			if (!IsSpawning)
				return;

			IsSpawning = false;
			if (lastSpawnCall != null) {
				StopCoroutine(lastSpawnCall);
				lastSpawnCall = null;
			}
#if DEBUG
			Debug.Log("Spawn stopped");
#endif
		}

		public static Stack<SpawnConfig>[] ParseSpawnPattern(
			string spawnPatternFilePath, int level = 1) {
			int targetLevel = Mathf.Max(1, level);
			var allLevels = new List<Dictionary<Type, Stack<SpawnConfig>>>();

			using (XmlReader reader = XmlReader.Create(spawnPatternFilePath)) {
				reader.MoveToContent();

				Type currentType = null;
				int limit = 1;
				int multiplier = 1;
				float rate = 1f;
				float delay = 0f;
				float minDistance = 10f;
				float maxDistance = 20f;

				var currentLevelGroups =
					new Dictionary<Type, Stack<SpawnConfig>>();
				var currentPatterns = new Stack<SpawnConfig>();

				while (reader.Read()) {
					if (reader.NodeType == XmlNodeType.Element) {
						switch (reader.Name) {
						case "level":
							currentLevelGroups =
								new Dictionary<Type, Stack<SpawnConfig>>();
							break;

						case "spawnable":
							string attr = reader.GetAttribute("type");
							if (string.IsNullOrEmpty(attr))
								throw new UnityException(
									"Spawnable type not specified in pattern.");

							currentType = ResolveSpawnableType(
								attr, spawnPatternFilePath);
							currentPatterns.Clear();
							break;

						case "pattern":
							string repeatAttr = reader.GetAttribute("repeat");
							multiplier = int.TryParse(
								repeatAttr, out int parsedRepeat)
								? Mathf.Max(1, parsedRepeat)
								: 1;
							break;

						case "limit":
							limit = Mathf.Clamp(
								reader.ReadElementContentAsInt(),
								0, Spawnable.GLOBAL_SPAWN_LIMIT);
							break;

						case "rate":
							rate = Mathf.Max(
								MIN_SPAWN_RATE,
								reader.ReadElementContentAsFloat());
							break;

						case "delay":
							delay = Mathf.Max(
								0f, reader.ReadElementContentAsFloat());
							break;

						case "maxDistance":
							maxDistance = reader.ReadElementContentAsFloat();
							break;

						case "minDistance":
							minDistance = reader.ReadElementContentAsFloat();
							break;
						}
					}
					else if (reader.NodeType == XmlNodeType.EndElement) {
						switch (reader.Name) {
						case "pattern":
							var pattern = new SpawnConfig(
								currentType, limit, rate, delay,
								minDistance, maxDistance);
							for (int i = 0; i < multiplier; i++)
								currentPatterns.Push(pattern);
							multiplier = 1;
							break;

						case "spawnable":
							if (currentType != null) {
								Stack<SpawnConfig> group;
								if (!currentLevelGroups.TryGetValue(
									currentType, out group)) {
									group = new Stack<SpawnConfig>();
									currentLevelGroups.Add(currentType, group);
								}

								foreach (SpawnConfig p in currentPatterns)
									group.Push(p);
							}

							currentPatterns.Clear();
							break;

						case "level":
							allLevels.Add(currentLevelGroups);
							if (allLevels.Count == targetLevel)
								return ExtractLevelPatterns(
									currentLevelGroups, 0);
							break;
						}
					}
				}
			}

			if (allLevels.Count == 0)
				return Array.Empty<Stack<SpawnConfig>>();

			int extraLevels = targetLevel - allLevels.Count;
			return ExtractLevelPatterns(
				allLevels[allLevels.Count - 1], extraLevels);
		}

		private static Type ResolveSpawnableType(
			string typeName, string filePath) {
			switch (typeName) {
			case nameof(Crasher):
				return typeof(Crasher);
			case nameof(Drone):
				return typeof(Drone);
			case nameof(BulletCapsule):
				return typeof(BulletCapsule);
			case nameof(HealthCapsule):
				return typeof(HealthCapsule);
			case nameof(ArmorCapsule):
				return typeof(ArmorCapsule);
			case nameof(PowerUpCapsule):
				return typeof(PowerUpCapsule);
			default:
				throw new UnityException(
					$"Error in {filePath}:\n" +
					$"{typeName} is not a valid type of spawnable.");
			}
		}

		private static Stack<SpawnConfig>[] ExtractLevelPatterns(
			Dictionary<Type, Stack<SpawnConfig>> levelGroups, int extraLevels) {
			var extracted = new Stack<SpawnConfig>[levelGroups.Count];
			int index = 0;

			foreach (var pair in levelGroups) {
				if (extraLevels <= 0) {
					extracted[index++] = new Stack<SpawnConfig>(pair.Value);
					continue;
				}

				bool isEnemy = pair.Key.IsSubclassOf(typeof(Enemy));
				var scaled = new Stack<SpawnConfig>();
				foreach (SpawnConfig cfg in pair.Value) {
					if (!isEnemy) {
						scaled.Push(cfg);
						continue;
					}

					int scaledLimit = Mathf.Min(
						cfg.limit + extraLevels * 2,
						MAX_ACTIVE_ENEMIES * 2);
					float scaledRate = Mathf.Max(
						MIN_SPAWN_RATE,
						cfg.rate - extraLevels * 0.1f);
					scaled.Push(new SpawnConfig(
						cfg.type, scaledLimit, scaledRate,
						cfg.delay, cfg.minDistance, cfg.maxDistance));
				}

				extracted[index++] = scaled;
			}

			return extracted;
		}

		public static void SpawnerFactory(
			Stack<SpawnConfig>[] spawnPatterns, int index,
			ref Dictionary<Type, List<Spawner>> spawners,
			ref Stack<Spawner> stashedSpawners) {
			if (spawners == null)
				spawners = new Dictionary<Type, List<Spawner>>();
			if (stashedSpawners == null)
				stashedSpawners = new Stack<Spawner>();
			if (spawnPatterns == null || index >= spawnPatterns.Length)
				return;

			var requiredTypes = new HashSet<Type>();
			for (int i = index; i < spawnPatterns.Length; i++) {
				if (spawnPatterns[i] != null && spawnPatterns[i].Count > 0)
					requiredTypes.Add(spawnPatterns[i].Peek().type);
			}

			var unusedTypes = new List<Type>();
			foreach (var pair in spawners) {
				if (!requiredTypes.Contains(pair.Key))
					unusedTypes.Add(pair.Key);
			}

			foreach (Type unusedType in unusedTypes) {
				List<Spawner> list = spawners[unusedType];
				for (int i = 0; i < list.Count; i++) {
					list[i].StopSpawning();
					stashedSpawners.Push(list[i]);
				}

				spawners.Remove(unusedType);
			}

			for (int id = index; id < spawnPatterns.Length; id++) {
				Stack<SpawnConfig> pattern = spawnPatterns[id];
				if (pattern == null || pattern.Count == 0)
					continue;

				Type type = pattern.Peek().type;
				if (!spawners.TryGetValue(type, out List<Spawner> activeList)) {
					activeList = new List<Spawner>();
					spawners.Add(type, activeList);
				}

				int required = pattern.Count;
				if (activeList.Count > required) {
					for (int i = required; i < activeList.Count; i++) {
						activeList[i].StopSpawning();
						stashedSpawners.Push(activeList[i]);
					}

					int excess = activeList.Count - required;
					activeList.RemoveRange(required, excess);
				}

				while (activeList.Count < required) {
					Spawner next = stashedSpawners.Count > 0
						? stashedSpawners.Pop()
						: InstantiateSpawnerPrefab();
					activeList.Add(next);
				}

				for (int i = 0; i < activeList.Count; i++)
					activeList[i].Configure(pattern.Pop());

				EnsurePoolsPopulated(type);
			}
		}

		private static Spawner InstantiateSpawnerPrefab() {
			Spawner prefab = Resources.Load<Spawner>(Prefabs.SPAWNER);
			return prefab != null ? Instantiate(prefab) : Create();
		}

		private static void EnsurePoolsPopulated(Type type) {
			if (type.IsSubclassOf(typeof(Enemy))) {
				if (type == typeof(Crasher)
					&& Spawnable.Pool<Crasher>.Instance.Count == 0)
					Spawnable.Pool<Crasher>.Instance.Populate();
				else if (type == typeof(Drone)
					&& Spawnable.Pool<Drone>.Instance.Count == 0) {
					Spawnable.Pool<Drone>.Instance.Populate();
					if (Spawnable.Pool<EnemyBullet>.Instance.Count == 0)
						Spawnable.Pool<EnemyBullet>.Instance.Populate();
				}

				if (Spawnable.Pool<Portal>.Instance.Count == 0)
					Spawnable.Pool<Portal>.Instance.Populate();
			}
			else if (type == typeof(ArmorCapsule)
				&& Spawnable.Pool<ArmorCapsule>.Instance.Count == 0)
				Spawnable.Pool<ArmorCapsule>.Instance.Populate();
			else if (type == typeof(BulletCapsule)
				&& Spawnable.Pool<BulletCapsule>.Instance.Count == 0)
				Spawnable.Pool<BulletCapsule>.Instance.Populate();
			else if (type == typeof(HealthCapsule)
				&& Spawnable.Pool<HealthCapsule>.Instance.Count == 0)
				Spawnable.Pool<HealthCapsule>.Instance.Populate();
			else if (type == typeof(PowerUpCapsule)
				&& Spawnable.Pool<PowerUpCapsule>.Instance.Count == 0)
				Spawnable.Pool<PowerUpCapsule>.Instance.Populate();
		}
	}
}
