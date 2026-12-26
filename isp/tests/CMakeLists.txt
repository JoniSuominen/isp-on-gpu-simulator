# Supplied. You don't need to edit this file.
include(FetchContent)
include(GoogleTest)
set(gtest_force_shared_crt ON CACHE BOOL "" FORCE)
set(INSTALL_GTEST OFF CACHE BOOL "" FORCE)
FetchContent_Declare(googletest
  GIT_REPOSITORY https://github.com/google/googletest.git
  GIT_TAG v1.18.0
  GIT_SHALLOW TRUE)
FetchContent_MakeAvailable(googletest)

# The fake sensor data, written to scene.raw in the build folder.
add_executable(make_scene ../tools/make_scene.cpp)
target_link_libraries(make_scene PRIVATE isp_core)
add_custom_command(OUTPUT ${CMAKE_BINARY_DIR}/scene.raw
  COMMAND make_scene ${CMAKE_BINARY_DIR}/scene.raw DEPENDS make_scene)
add_custom_target(scene ALL DEPENDS ${CMAKE_BINARY_DIR}/scene.raw)

# A test joins the build once the file it waits for exists. CMake looks again on every build.
file(GLOB found CONFIGURE_DEPENDS ${PROJECT_SOURCE_DIR}/src/*.hpp ${CMAKE_CURRENT_SOURCE_DIR}/my_*.cpp)

function(exercise number waits_for source)
  if(NOT "${PROJECT_SOURCE_DIR}/${waits_for}" IN_LIST found)
    message(STATUS "Exercise ${number}: waiting for isp/${waits_for}")
    return()
  endif()
  message(STATUS "Exercise ${number}: on")
  string(REPLACE "." "_" name "ex${number}")
  add_executable(${name} ${source})
  target_link_libraries(${name} PRIVATE isp_core GTest::gtest_main)
  gtest_discover_tests(${name} TEST_PREFIX "${number}/")
endfunction()

exercise(1.1 src/version.hpp ex1_1_version.cpp)
exercise(1.2 src/raw_image.hpp ex1_2_raw_image.cpp)
exercise(1.3 src/raw_file.hpp ex1_3_raw_file.cpp)
exercise(1.4 src/view.hpp ex1_4_view.cpp)

# 1.5 runs your test three times: on correct code, then on two versions with a bug.
if("${CMAKE_CURRENT_SOURCE_DIR}/my_clip_test.cpp" IN_LIST found)
  message(STATUS "Exercise 1.5: on")
  foreach(version good bug_a bug_b)
    add_executable(ex1_5_${version} my_clip_test.cpp ../lab/clip_${version}.cpp)
    target_include_directories(ex1_5_${version} PRIVATE ../lab)
    target_link_libraries(ex1_5_${version} PRIVATE GTest::gtest_main)
  endforeach()
  add_test(NAME "1.5 passes on correct code" COMMAND ex1_5_good)
  add_test(NAME "1.5 catches bug a" COMMAND ex1_5_bug_a)
  add_test(NAME "1.5 catches bug b" COMMAND ex1_5_bug_b)
  set_tests_properties("1.5 catches bug a" "1.5 catches bug b" PROPERTIES WILL_FAIL TRUE)
else()
  message(STATUS "Exercise 1.5: waiting for isp/tests/my_clip_test.cpp")
endif()

# Runs a GPU test again under NVIDIA's memory checker. A kernel can read and write
# outside its arrays and still produce the right pixels; this catches it.
function(memory_check number)
  string(REPLACE "." "_" name "ex${number}")
  if(NOT TARGET ${name})
    return()
  endif()
  if(NOT COMPUTE_SANITIZER)
    message(STATUS "Exercise ${number}: no memory check, compute-sanitizer not found")
    return()
  endif()
  add_test(NAME "${number} stays inside its memory" COMMAND ${COMPUTE_SANITIZER} --error-exitcode 1 $<TARGET_FILE:${name}>)
endfunction()

exercise(2.2 src/black_level.hpp ex2_2_black_level.cpp)
if(ISP_CUDA)
  get_filename_component(cuda_bin "${CMAKE_CUDA_COMPILER}" DIRECTORY)
  find_program(COMPUTE_SANITIZER compute-sanitizer HINTS "${cuda_bin}")
  exercise(2.1 src/thread_ids.hpp ex2_1_thread_ids.cpp)
  exercise(2.3 src/black_level_gpu.hpp ex2_3_black_level_gpu.cpp)
  memory_check(2.3)
  exercise(2.4 src/white_balance_gpu.hpp ex2_4_white_balance_gpu.cpp)
  memory_check(2.4)
  exercise(2.5 src/gpu_buffer.hpp ex2_5_gpu_buffer.cu)
endif()
