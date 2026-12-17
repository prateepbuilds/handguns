using UnityEngine;

namespace ShootAR {
	public class HealthCapsule : Capsule
	{
		private const int REWARD = 1;

		private static float? prefabSpeed;

		public static HealthCapsule Create(float speed, Player targetPlayer) {
			HealthCapsule capsule = new GameObject(nameof(HealthCapsule))
				.AddComponent<HealthCapsule>();
			capsule.SetBase(speed, targetPlayer);
			return capsule;
		}

		protected void Awake() {
			if (prefabSpeed == null) {
				HealthCapsule prefab =
					Resources.Load<HealthCapsule>(Prefabs.HEALTH_CAPSULE);
				prefabSpeed = prefab != null ? prefab.Speed : DEFAULT_SPEED;
			}
		}

		protected override void GivePowerUp() {
			if (player != null)
				player.Health += REWARD;
		}

		public override void Destroy() {
			base.Destroy();
			ReturnToPool<HealthCapsule>();
		}

		public override void ResetState() {
			if (prefabSpeed != null)
				Speed = prefabSpeed.Value;
		}
	}
}
