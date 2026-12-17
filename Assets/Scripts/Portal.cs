using System.Collections;
using UnityEngine;

namespace ShootAR {
	public class Portal : Spawnable
	{
		private const float FALLBACK_DURATION = 2f;

		[SerializeField]
		private new ParticleSystem animation;

		private Coroutine returnRoutine;

		public void OnEnable() {
			if (animation != null)
				animation.Play();

			returnRoutine = StartCoroutine(ReturnWhenFinished());
		}

		private void OnDisable() {
			if (returnRoutine != null) {
				StopCoroutine(returnRoutine);
				returnRoutine = null;
			}
		}

		private IEnumerator ReturnWhenFinished() {
			if (animation != null) {
				yield return new WaitWhile(
					() => animation != null && animation.IsAlive(true));
			}
			else {
				yield return new WaitForSeconds(FALLBACK_DURATION);
			}

			Destroy();
		}

		public override void ResetState() {
			if (animation != null)
				animation.Stop();
		}

		public override void Destroy() {
			ReturnToPool<Portal>();
		}
	}
}
