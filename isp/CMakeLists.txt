cmake_minimum_required(VERSION 3.24)
project(isp LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)
set(CMAKE_EXPORT_COMPILE_COMMANDS ON)
if(NOT CMAKE_BUILD_TYPE AND NOT CMAKE_CONFIGURATION_TYPES)
  set(CMAKE_BUILD_TYPE Debug CACHE STRING "" FORCE)
endif()

# Everything except main.cpp goes in a library, so the app and the tests share it.
add_library(isp_core
  src/scene.cpp
  src/png.cpp
  # Part 1: add your .cpp files here.
)
target_include_directories(isp_core PUBLIC src)
if(NOT MSVC)
  target_compile_options(isp_core PRIVATE $<$<COMPILE_LANGUAGE:CXX>:-Wall -Wextra>)
endif()

# Part 2 turns this on.
option(ISP_CUDA "Build the CUDA code" OFF)
if(ISP_CUDA)
  set(CMAKE_CUDA_ARCHITECTURES native CACHE STRING "GPU to build for; native is the one in this computer")
  enable_language(CUDA)
  set(CMAKE_CUDA_STANDARD 20)
  target_compile_definitions(isp_core PUBLIC ISP_CUDA)
  target_sources(isp_core PRIVATE
    # Part 2: add your .cu files here.
  )
endif()

add_executable(isp src/main.cpp)
target_link_libraries(isp PRIVATE isp_core)

enable_testing()
add_subdirectory(tests)
