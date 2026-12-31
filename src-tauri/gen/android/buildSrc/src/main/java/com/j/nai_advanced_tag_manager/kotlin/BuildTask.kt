import java.io.File
import org.apache.tools.ant.taskdefs.condition.Os
import org.gradle.api.DefaultTask
import org.gradle.api.GradleException
import org.gradle.api.logging.LogLevel
import org.gradle.api.tasks.Input
import org.gradle.api.tasks.TaskAction
import javax.inject.Inject
import org.gradle.process.ExecOperations

abstract class BuildTask : DefaultTask() {
    @get:Inject
    abstract val execOperations: ExecOperations

    @Input
    var rootDirRel: String? = null
    @Input
    var projectDir: String? = null
    @Input
    var target: String? = null
    @Input
    var release: Boolean? = null

    @TaskAction
    fun assemble() {
        // tauri android build already compiles its first target before invoking Gradle; when it passes
        // TAURI_SKIP_GRADLE_RUST=<target>, skip the duplicate android-studio-script Cargo pass if the .so exists
        val skipTargets = System.getenv("TAURI_SKIP_GRADLE_RUST")
            ?.split(',')
            ?.map { it.trim() }
            ?: emptyList()
        if (target != null && (skipTargets.contains("1") || skipTargets.contains("true") || skipTargets.contains(target))) {
            val abi = when (target) {
                "aarch64" -> "arm64-v8a"
                "armv7" -> "armeabi-v7a"
                "i686" -> "x86"
                "x86_64" -> "x86_64"
                else -> null
            }
            val jniLib = abi?.let { File(projectDir, "src/main/jniLibs/$it/libnai_ats_lib.so") }
            if (jniLib != null && jniLib.exists()) {
                logger.lifecycle("Skipping duplicate Rust build for $target (${jniLib.path} already exists)")
                return
            }
        }

        val executable = """pnpm""";
        try {
            runTauriCli(executable)
        } catch (e: Exception) {
            if (Os.isFamily(Os.FAMILY_WINDOWS)) {
                // Try different Windows-specific extensions
                val fallbacks = listOf(
                    "$executable.exe",
                    "$executable.cmd",
                    "$executable.bat",
                )

                var lastException: Exception = e
                for (fallback in fallbacks) {
                    try {
                        runTauriCli(fallback)
                        return
                    } catch (fallbackException: Exception) {
                        lastException = fallbackException
                    }
                }
                throw lastException
            } else {
                throw e;
            }
        }
    }

    fun runTauriCli(executable: String) {
        val rootDirRel = rootDirRel ?: throw GradleException("rootDirRel cannot be null")
        val target = target ?: throw GradleException("target cannot be null")
        val release = release ?: throw GradleException("release cannot be null")
        val args = listOf("tauri", "android", "android-studio-script");

        execOperations.exec {
            workingDir(File(projectDir, rootDirRel))
            executable(executable)
            args(args)
            if (logger.isEnabled(LogLevel.DEBUG)) {
                args("-vv")
            } else if (logger.isEnabled(LogLevel.INFO)) {
                args("-v")
            }
            if (release) {
                args("--release")
            }
            args(listOf("--target", target))
        }.assertNormalExitValue()
    }
}