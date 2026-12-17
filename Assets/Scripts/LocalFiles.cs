using System.IO;
using UnityEngine;

namespace ShootAR {
	public static class LocalFiles
	{
		/// <summary>
		/// Copy file from Resources to PersistentDataPath.
		/// </summary>
		/// <param name="resource">
		/// The file to be copied without extension.
		/// </param>
		/// <param name="targetFile">
		/// The relative target path under persistentDataPath.
		/// </param>
		public static void CopyResourceToPersistentData(
			string resource, string targetFile) {
			string fullPath = Path.Combine(
				Application.persistentDataPath, targetFile);

			TextAsset requestedFile = Resources.Load<TextAsset>(resource);
			if (requestedFile == null)
				throw new UnityException(
					$"File not found in Resources: {resource}");

			string directory = Path.GetDirectoryName(fullPath);
			if (!string.IsNullOrEmpty(directory)
				&& !Directory.Exists(directory))
				Directory.CreateDirectory(directory);

			File.WriteAllBytes(fullPath, requestedFile.bytes);
		}
	}
}
