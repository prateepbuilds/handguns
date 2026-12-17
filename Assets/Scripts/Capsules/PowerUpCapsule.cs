using UnityEngine;

namespace ShootAR {
	public class PowerUpCapsule : Capsule
	{
		private const float RAPID_FIRE_DURATION = 8f;
		private const float COOLDOWN_MULTIPLIER = 0.4f;
		private const int BONUS_AMMO = 5;

		private static float? prefabSpeed;

		public static PowerUpCapsule Create(float speed, Player targetPlayer) {
			PowerUpCapsule capsule = new GameObject(nameof(PowerUpCapsule))
				.AddComponent<PowerUpCapsule>();
			capsule.SetBase(speed, targetPlayer);
			return capsule;
		}

		protected void Awake() {
			if (prefabSpeed == null) {
				PowerUpCapsule prefab =
					Resources.Load<PowerUpCapsule>(Prefabs.POWER_UP_CAPSULE);
				prefabSpeed = prefab != null ? prefab.Speed : DEFAULT_SPEED;
			}
		}

		protected override void GivePowerUp() {
			if (player == null)
				return;

			player.ActivateRapidFire(RAPID_FIRE_DURATION, COOLDOWN_MULTIPLIER);
			player.Ammo += BONUS_AMMO;
		}

		public override void Destroy() {
			base.Destroy();
			ReturnToPool<PowerUpCapsule>();
		}

		public override void ResetState() {
			if (prefabSpeed != null)
				Speed = prefabSpeed.Value;
		}
	}
}
