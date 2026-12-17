using System.Collections.Generic;
using ShootAR.Enemies;
using UnityEngine;

namespace ShootAR {
	[RequireComponent(typeof(Transform))]
	public abstract class Spawnable : MonoBehaviour
	{
		public const int GLOBAL_SPAWN_LIMIT = 50;

		[SerializeField, Range(0f, Mathf.Infinity)] private float speed;

		/// <summary>
		/// The speed at which this object is moving.
		/// </summary>
		public float Speed {
			get => speed;
			set {
				if (value < 0f)
					throw new UnityException(
						"Speed can not be a negative number.");

				speed = value;
			}
		}

		/// <summary>
		/// Object pool holding instantiated objects ready for reuse.
		/// </summary>
		public class Pool<T> where T : Spawnable
		{
			private static Pool<T> instance;
			public static Pool<T> Instance {
				get {
					if (instance == null)
						instance = new Pool<T>();
					else
						instance.PruneDestroyed();

					return instance;
				}
			}

			internal readonly Stack<T> objectStack =
				new Stack<T>(GLOBAL_SPAWN_LIMIT);

			private Pool() { }

			/// <summary>
			/// The number of objects available in the pool.
			/// </summary>
			public int Count => objectStack.Count;

			private void PruneDestroyed() {
				while (objectStack.Count > 0 && objectStack.Peek() == null)
					objectStack.Pop();
			}

			/// <summary>
			/// Fill the pool with copies of <paramref name="referenceObject"/>.
			/// </summary>
			public void Populate(
				T referenceObject, int lot = GLOBAL_SPAWN_LIMIT) {
				if (referenceObject == null) {
					string typeName = typeof(T).Name;
					throw new UnityException(
						$"Missing prefab reference for pool of {typeName}.");
				}

				PruneDestroyed();
				if (objectStack.Count > 0)
					return;

				int clampedLot = Mathf.Clamp(lot, 1, GLOBAL_SPAWN_LIMIT);
				for (int i = 0; i < clampedLot; i++) {
					T spawnedObject = Instantiate(referenceObject);
					spawnedObject.gameObject.SetActive(false);
					objectStack.Push(spawnedObject);
				}
			}

			/// <summary>
			/// Fill the pool with copies of the object loaded from Resources.
			/// </summary>
			public void Populate(int lot = GLOBAL_SPAWN_LIMIT) {
				string prefab = GetPrefabPath();
				if (string.IsNullOrEmpty(prefab))
					throw new UnityException(
						$"No prefab mapping found for {typeof(T).Name}.");

				Populate(Resources.Load<T>(prefab), lot);
			}

			private static string GetPrefabPath() {
				if (typeof(T) == typeof(Crasher))
					return Prefabs.CRASHER;
				if (typeof(T) == typeof(Drone))
					return Prefabs.DRONE;
				if (typeof(T) == typeof(ArmorCapsule))
					return Prefabs.ARMOR_CAPSULE;
				if (typeof(T) == typeof(HealthCapsule))
					return Prefabs.HEALTH_CAPSULE;
				if (typeof(T) == typeof(PowerUpCapsule))
					return Prefabs.POWER_UP_CAPSULE;
				if (typeof(T) == typeof(BulletCapsule))
					return Prefabs.BULLET_CAPSULE;
				if (typeof(T) == typeof(EnemyBullet))
					return Prefabs.ENEMY_BULLET;
				if (typeof(T) == typeof(Bullet))
					return Prefabs.BULLET;
				if (typeof(T) == typeof(Portal))
					return Prefabs.PORTAL;

				return string.Empty;
			}

			/// <summary>
			/// Request an available object of type <typeparamref name="T"/>.
			/// </summary>
			public T RequestObject() {
				PruneDestroyed();
				return objectStack.Count > 0 ? objectStack.Pop() : null;
			}

			/// <summary>
			/// Dereference all objects contained in the pool.
			/// </summary>
			public void Empty() {
				objectStack.Clear();
			}
		}

		/// <summary>
		/// Deactivates object and returns it to its pool.
		/// </summary>
		public void ReturnToPool<T>() where T : Spawnable {
			gameObject.SetActive(false);
			ResetState();

			var typedSelf = this as T;
			if (typedSelf != null
				&& !Pool<T>.Instance.objectStack.Contains(typedSelf))
				Pool<T>.Instance.objectStack.Push(typedSelf);
		}

		/// <summary>
		/// Reset object to default values.
		/// </summary>
		public abstract void ResetState();

		public abstract void Destroy();
	}
}
