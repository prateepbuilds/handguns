using UnityEngine;

namespace ShootAR {
	[RequireComponent(typeof(Camera))]
	public class CameraRotator : MonoBehaviour
	{
		private const float MOUSE_SENSITIVITY = 5f;
		private const float MAX_PITCH = 89f;

		private float mouseY;
		private float mouseX;
		private bool gyroActive;

		/// <summary>
		/// The main camera rotates relative to this container.
		/// </summary>
		private GameObject cameraContainer;

		private void Awake() {
			cameraContainer = new GameObject("Camera Container");
		}

		private void Start() {
			cameraContainer.transform.SetPositionAndRotation(
				transform.position, Quaternion.identity);
			transform.SetParent(cameraContainer.transform, false);
			transform.localPosition = Vector3.zero;

			gyroActive = SystemInfo.supportsGyroscope;
			if (gyroActive) {
				Input.gyro.enabled = true;
				Input.gyro.updateInterval = 1f / 60f;
				cameraContainer.transform.rotation =
					Quaternion.Euler(90f, 0f, 0f);
			}
		}

		private void Update() {
			if (gyroActive && Input.gyro.enabled) {
				Quaternion attitude = Input.gyro.attitude;
				if (attitude != Quaternion.identity || !Application.isEditor) {
					transform.localRotation = GyroToUnity(attitude);
					return;
				}
			}

#if UNITY_EDITOR
			if (Input.GetButton("Fire2")) {
				mouseY = Mathf.Clamp(
					mouseY + MOUSE_SENSITIVITY * Input.GetAxis("Mouse Y"),
					-MAX_PITCH,
					MAX_PITCH);
				mouseX += MOUSE_SENSITIVITY * Input.GetAxis("Mouse X");
				transform.localRotation = Quaternion.Euler(-mouseY, mouseX, 0f);
			}
#endif
		}

		/// <summary>
		/// Converts right-handed gyro attitude to Unity left-handed space.
		/// </summary>
		private static Quaternion GyroToUnity(Quaternion attitude) {
			return new Quaternion(
				attitude.x, attitude.y, -attitude.z, -attitude.w);
		}
	}
}
