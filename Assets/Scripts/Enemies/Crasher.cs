using UnityEngine;

namespace ShootAR.Enemies {
	[RequireComponent(typeof(SphereCollider))]
	public class Crasher : Boopboop
	{
		private static float? prefabSpeed;
		private static ulong? prefabPoints;
		private static int? prefabDamage;

		protected override void Awake() {
			base.Awake();
			if (prefabSpeed == null
				|| prefabPoints == null
				|| prefabDamage == null) {
				Crasher prefab = Resources.Load<Crasher>(Prefabs.CRASHER);
				if (prefab != null) {
					prefabSpeed = prefabSpeed ?? prefab.Speed;
					prefabPoints = prefabPoints ?? prefab.PointsValue;
					prefabDamage = prefabDamage ?? prefab.Damage;
				}
			}
		}

		public override void ResetState() {
			base.ResetState();
			if (prefabSpeed != null)
				Speed = prefabSpeed.Value;
			if (prefabPoints != null)
				PointsValue = prefabPoints.Value;
			if (prefabDamage != null)
				Damage = prefabDamage.Value;
		}

		public override void Destroy() {
			base.Destroy();
			ReturnToPool<Crasher>();
		}

		public override void Attack() {
			transform.LookAt(Vector3.zero, Vector3.up);
			MoveTo(Vector3.zero);
		}

		protected override void Harm(Player target) {
			if (sfx != null && sfx.clip != null)
				sfx.Play();

			StopMoving();
			target.GetDamaged(Damage);

			if (Camera.main != null) {
				Vector3 cameraForward = Camera.main.transform.forward;
				Vector3 retreatPosition =
					target.transform.position - cameraForward * 50f
					+ Random.insideUnitSphere * 25f;
				transform.position = retreatPosition;
			}
		}

		protected void FixedUpdate() {
			if (!AiEnabled)
				return;

			if (!IsMoving)
				Attack();
			else
				transform.LookAt(Vector3.zero, Vector3.up);
		}
	}
}
