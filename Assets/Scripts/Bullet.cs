using UnityEngine;

namespace ShootAR {
	[RequireComponent(typeof(Rigidbody), typeof(SphereCollider))]
	public class Bullet : Spawnable
	{
		public const float MAX_TRAVEL_DISTANCE = 70f;

		/// <summary>
		/// Total count of spawned bullets during the current session.
		/// </summary>
		public static int Count { get; private set; }

		/// <summary>
		/// Count of currently active bullets.
		/// </summary>
		public static int ActiveCount { get; private set; }

		private static float? bulletPrefabSpeed;
		private Rigidbody body;
		private bool countedActive;

		public static Bullet Create(float speed) {
			Bullet bullet =
				new GameObject(nameof(Bullet)).AddComponent<Bullet>();

			bullet.GetComponent<Rigidbody>().useGravity = false;
			bullet.GetComponent<SphereCollider>().isTrigger = true;
			bullet.Speed = speed;

			bullet.gameObject.SetActive(false);
			return bullet;
		}

		protected void Awake() {
			body = GetComponent<Rigidbody>();
			if (bulletPrefabSpeed == null) {
				Bullet prefab = Resources.Load<Bullet>(Prefabs.BULLET);
				if (prefab != null)
					bulletPrefabSpeed = prefab.Speed;
			}
		}

		private void OnEnable() {
			if (body == null)
				body = GetComponent<Rigidbody>();

			if (body != null)
				body.velocity = transform.forward * Speed;

			if (!countedActive) {
				Count++;
				ActiveCount++;
				countedActive = true;
			}
		}

		private void OnDisable() {
			if (body != null)
				body.velocity = Vector3.zero;

			if (countedActive) {
				ActiveCount = Mathf.Max(0, ActiveCount - 1);
				countedActive = false;
			}
		}

		private void LateUpdate() {
			if (transform.position.magnitude >= MAX_TRAVEL_DISTANCE)
				Destroy();
		}

		protected void OnTriggerEnter(Collider other) {
			Spawnable target = other.GetComponent<Enemies.Enemy>()
				?? other.GetComponentInParent<Enemies.Enemy>()
				?? (Spawnable)(other.GetComponent<Capsule>()
				?? other.GetComponentInParent<Capsule>());

			if (target != null) {
				target.Destroy();
				Destroy();
			}
		}

		public override void ResetState() {
			if (bulletPrefabSpeed != null)
				Speed = bulletPrefabSpeed.Value;
		}

		public override void Destroy() {
			ReturnToPool<Bullet>();
		}
	}
}
