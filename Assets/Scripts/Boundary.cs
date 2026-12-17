using System;
using UnityEngine;

namespace ShootAR {
	[Obsolete("Objects don't need to be destroyed anymore after the " +
		"introduction of object pools. Bullets themselves check their " +
		"distance from the player and then return to the pool.")]
	public class Boundary : MonoBehaviour
	{
		private void OnTriggerExit(Collider other) {
			Destroy(other.gameObject);
		}
	}
}
